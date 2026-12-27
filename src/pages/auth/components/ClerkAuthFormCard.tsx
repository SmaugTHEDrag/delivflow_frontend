import { useAuth } from '@clerk/react'
import { useSignIn, useSignUp } from '@clerk/react/legacy'
import { ArrowRight, AtSign, KeyRound, Mail, UserRound } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { useAppDispatch, useAppSelector } from '@/app/hooks'
import { useAuthBootstrap } from '@/features/auth/authBootstrapContext'
import { signOutClerk } from '@/features/auth/clerkTokenBridge'
import { setUnauthenticated } from '@/features/auth/authSlice'
import { baseApi } from '@/services/api/baseApi'
import AuthInput from './AuthInput'
import GoogleAuthButton from './GoogleAuthButton'
import PasswordInput from './PasswordInput'

type AuthMode = 'login' | 'register'
type FormField =
  | 'firstName'
  | 'lastName'
  | 'username'
  | 'email'
  | 'password'
  | 'terms'
  | 'code'
type FormErrors = Partial<Record<FormField, string>>

interface ClerkErrorItem {
  code?: string
  message?: string
  longMessage?: string
  meta?: { paramName?: string }
}

const registerSchema = z.object({
  firstName: z.string()
    .refine((value) => value.trim().length > 0, 'Enter your first name.')
    .max(160, 'First name must be 160 characters or fewer.'),
  lastName: z.string()
    .refine((value) => value.trim().length > 0, 'Enter your last name.')
    .max(160, 'Last name must be 160 characters or fewer.'),
  username: z.string()
    .min(1, 'Enter a username.')
    .min(3, 'Username must be at least 3 characters.')
    .max(100, 'Username must be 100 characters or fewer.')
    .regex(/^[a-zA-Z0-9._-]+$/, 'Use only letters, numbers, dots, underscores, and hyphens.'),
  email: z.string()
    .min(1, 'Enter your email address.')
    .max(320, 'Email must be 320 characters or fewer.')
    .email('Enter a valid email address.'),
  password: z.string()
    .min(1, 'Enter your password.')
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be 128 characters or fewer.'),
})

const registerFields = new Set<FormField>([
  'firstName',
  'lastName',
  'username',
  'email',
  'password',
])

const clerkParamToField: Record<string, FormField> = {
  identifier: 'email',
  email_address: 'email',
  password: 'password',
  username: 'username',
  first_name: 'firstName',
  last_name: 'lastName',
  code: 'code',
}

function isSessionExistsError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('errors' in error)) {
    return false
  }
  const rawErrors = (error as { errors?: unknown }).errors
  if (!Array.isArray(rawErrors)) return false
  return (rawErrors as ClerkErrorItem[]).some((item) => item.code === 'session_exists')
}

function parseClerkError(error: unknown, fallback: string): { message: string; fields?: FormErrors } {
  if (typeof error === 'object' && error !== null && 'errors' in error) {
    const rawErrors = (error as { errors?: unknown }).errors
    if (Array.isArray(rawErrors) && rawErrors.length > 0) {
      const items = rawErrors as ClerkErrorItem[]
      const fields: FormErrors = {}
      for (const item of items) {
        const param = item.meta?.paramName
        const field = param ? clerkParamToField[param] : undefined
        const text = item.longMessage || item.message
        if (field && text) {
          fields[field] ??= text
        }
      }
      const primary = items[0]?.longMessage || items[0]?.message || fallback
      return Object.keys(fields).length > 0
        ? { message: primary, fields }
        : { message: primary }
    }
  }
  if (error instanceof Error && error.message) {
    return { message: error.message }
  }
  return { message: fallback }
}

interface ClerkAuthFormCardProps {
  mode: AuthMode
  returnUrl?: string
}

function ClerkAuthFormCard({ mode, returnUrl = '/dashboard' }: ClerkAuthFormCardProps) {
  const isRegister = mode === 'register'
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const authStatus = useAppSelector((state) => state.auth.status)
  const { retrySession, isRestoring } = useAuthBootstrap()
  const { isLoaded: isAuthLoaded, isSignedIn } = useAuth()
  const { isLoaded: isSignInLoaded, signIn, setActive: setSignInActive } = useSignIn()
  const { isLoaded: isSignUpLoaded, signUp, setActive: setSignUpActive } = useSignUp()
  const [isSigningOut, setIsSigningOut] = useState(false)

  const submitLocked = useRef(false)
  const [isPending, setIsPending] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [errors, setErrors] = useState<FormErrors>({})
  const [feedback, setFeedback] = useState('')

  // Email verification step for Clerk Sign-Up
  const [pendingVerification, setPendingVerification] = useState(false)
  const [verificationCode, setVerificationCode] = useState('')
  const [isResending, setIsResending] = useState(false)
  const [resendFeedback, setResendFeedback] = useState('')

  const validate = (): FormErrors => {
    const nextErrors: FormErrors = {}
    if (isRegister) {
      const result = registerSchema.safeParse({
        firstName,
        lastName,
        username,
        email,
        password,
      })
      if (!result.success) {
        for (const issue of result.error.issues) {
          const field = issue.path[0]
          if (typeof field === 'string' && registerFields.has(field as FormField)) {
            nextErrors[field as FormField] ??= issue.message
          }
        }
      }
      if (!acceptedTerms) {
        nextErrors.terms = 'Please accept the Terms of Service to continue.'
      }
      return nextErrors
    }
    if (!email.trim()) {
      nextErrors.email = 'Enter your email address.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.'
    }
    if (!password) {
      nextErrors.password = 'Enter your password.'
    }
    return nextErrors
  }

  const updateField = (field: FormField, value: string) => {
    if (field === 'firstName') setFirstName(value)
    if (field === 'lastName') setLastName(value)
    if (field === 'username') setUsername(value)
    if (field === 'email') setEmail(value)
    if (field === 'password') setPassword(value)
    if (field === 'code') setVerificationCode(value)
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }))
    setFeedback('')
  }

  const handleSwitchAccount = async () => {
    setIsSigningOut(true)
    dispatch(setUnauthenticated())
    dispatch(baseApi.util.resetApiState())
    try {
      await signOutClerk({ redirectUrl: '/login' })
    } catch {
      navigate('/login', { replace: true })
    } finally {
      setIsSigningOut(false)
    }
  }

  const handleGoogleAuth = async () => {
    if (isAuthLoaded && isSignedIn) {
      retrySession()
      navigate(returnUrl || '/dashboard', { replace: true })
      return
    }
    const redirectConfig = {
      strategy: 'oauth_google' as const,
      redirectUrl: '/login/sso-callback',
      redirectUrlComplete: returnUrl || '/dashboard',
    }
    try {
      if (isRegister) {
        if (!isSignUpLoaded || !signUp) {
          throw new Error('Authentication is still initializing.')
        }
        await signUp.authenticateWithRedirect(redirectConfig)
      } else {
        if (!isSignInLoaded || !signIn) {
          throw new Error('Authentication is still initializing.')
        }
        await signIn.authenticateWithRedirect(redirectConfig)
      }
    } catch (error) {
      if (isSessionExistsError(error)) {
        retrySession()
        navigate(returnUrl || '/dashboard', { replace: true })
        return
      }
      throw error
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitLocked.current) return
    const nextErrors = validate()
    setErrors(nextErrors)
    setFeedback('')

    if (Object.keys(nextErrors).length > 0) {
      return
    }

    if (isRegister) {
      if (!isSignUpLoaded || !signUp) {
        setFeedback('Authentication is still initializing. Please try again.')
        return
      }
      submitLocked.current = true
      setIsPending(true)
      try {
        const result = await signUp.create({
          emailAddress: email.trim(),
          password,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          username: username.trim(),
        })
        if (result.status === 'complete' && result.createdSessionId) {
          await setSignUpActive({ session: result.createdSessionId })
          navigate(returnUrl || '/dashboard', { replace: true })
          return
        }
        await signUp.prepareEmailAddressVerification({ strategy: 'email_code' })
        setPendingVerification(true)
      } catch (error) {
        if (isSessionExistsError(error)) {
          retrySession()
          navigate(returnUrl || '/dashboard', { replace: true })
          return
        }
        const parsed = parseClerkError(
          error,
          'Unable to complete registration right now. Please try again.',
        )
        setErrors((current) => ({ ...current, ...parsed.fields }))
        setFeedback(parsed.message)
      } finally {
        setIsPending(false)
        submitLocked.current = false
      }
      return
    }

    if (!isSignInLoaded || !signIn) {
      setFeedback('Authentication is still initializing. Please try again.')
      return
    }
    submitLocked.current = true
    setIsPending(true)
    try {
      const result = await signIn.create({
        identifier: email.trim(),
        password,
      })
      if (result.status === 'complete' && result.createdSessionId) {
        await setSignInActive({ session: result.createdSessionId })
        navigate(returnUrl || '/dashboard', { replace: true })
        return
      }
      setFeedback('Additional verification is required to complete sign-in.')
    } catch (error) {
      if (isSessionExistsError(error)) {
        retrySession()
        navigate(returnUrl || '/dashboard', { replace: true })
        return
      }
      const parsed = parseClerkError(
        error,
        'Invalid email or password. Please try again.',
      )
      setErrors((current) => ({ ...current, ...parsed.fields }))
      setFeedback(parsed.message)
    } finally {
      setPassword('')
      setIsPending(false)
      submitLocked.current = false
    }
  }

  const handleVerifyCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitLocked.current) return
    const trimmedCode = verificationCode.trim()
    if (!trimmedCode) {
      setErrors({ code: 'Enter the verification code from your email.' })
      return
    }
    if (!isSignUpLoaded || !signUp) {
      setFeedback('Authentication is still initializing. Please try again.')
      return
    }

    submitLocked.current = true
    setIsPending(true)
    setFeedback('')
    setResendFeedback('')
    try {
      const result = await signUp.attemptEmailAddressVerification({
        code: trimmedCode,
      })
      if (result.status === 'complete' && result.createdSessionId) {
        await setSignUpActive({ session: result.createdSessionId })
        navigate(returnUrl || '/dashboard', { replace: true })
        return
      }
      setFeedback('Verification could not be completed. Please check your code and try again.')
    } catch (error) {
      const parsed = parseClerkError(
        error,
        'Invalid or expired verification code. Please try again.',
      )
      setErrors((current) => ({ ...current, ...parsed.fields }))
      setFeedback(parsed.message)
    } finally {
      setIsPending(false)
      submitLocked.current = false
    }
  }

  const handleResendCode = async () => {
    if (isResending || !isSignUpLoaded || !signUp) return
    setIsResending(true)
    setResendFeedback('')
    setFeedback('')
    try {
      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' })
      setResendFeedback('A new verification code has been sent to your email.')
    } catch (error) {
      const parsed = parseClerkError(error, 'Could not resend verification code. Please try again.')
      setResendFeedback(parsed.message)
    } finally {
      setIsResending(false)
    }
  }

  const switchUrl = isRegister
    ? returnUrl !== '/dashboard'
      ? `/login?returnUrl=${encodeURIComponent(returnUrl)}`
      : '/login'
    : returnUrl !== '/dashboard'
      ? `/register?returnUrl=${encodeURIComponent(returnUrl)}`
      : '/register'

  if (isAuthLoaded && isSignedIn && authStatus === 'authenticated') {
    return <Navigate to={returnUrl || '/dashboard'} replace />
  }

  if (isAuthLoaded && isSignedIn && authStatus !== 'authenticated') {
    return (
      <section aria-labelledby="auth-form-title" className="auth-form-card">
        <div className="auth-form-heading">
          <h2 id="auth-form-title">You&apos;re already signed in</h2>
          <p>
            An active session was detected. Continue to your workspace or sign out to switch accounts.
          </p>
        </div>
        <div className="auth-form">
          <button
            className="auth-submit"
            disabled={isRestoring || isSigningOut}
            onClick={() => {
              retrySession()
              navigate(returnUrl || '/dashboard', { replace: true })
            }}
            type="button"
          >
            {isRestoring ? 'Checking session…' : 'Continue to dashboard'}
            {!isRestoring && <ArrowRight aria-hidden="true" size={17} />}
          </button>
          <button
            className="auth-resend-button"
            disabled={isSigningOut || isRestoring}
            onClick={() => void handleSwitchAccount()}
            type="button"
          >
            {isSigningOut ? 'Signing out…' : 'Sign out & switch account'}
          </button>
        </div>
      </section>
    )
  }

  if (pendingVerification) {
    return (
      <section aria-labelledby="auth-form-title" className="auth-form-card auth-register-card">
        <div className="auth-form-heading">
          <h2 id="auth-form-title">Verify your email</h2>
          <p>
            Enter the verification code sent to <strong>{email.trim()}</strong>.
          </p>
        </div>

        <form className="auth-form" noValidate onSubmit={handleVerifyCode}>
          <AuthInput
            autoComplete="one-time-code"
            error={errors.code}
            icon={<KeyRound size={17} />}
            id="auth-verification-code"
            label="Verification Code"
            name="code"
            onChange={(value) => updateField('code', value)}
            placeholder="Enter 6-digit code"
            value={verificationCode}
          />

          <button className="auth-submit" disabled={isPending} type="submit">
            {isPending ? 'Verifying…' : 'Verify & Continue'}
            {!isPending && <ArrowRight aria-hidden="true" size={17} />}
          </button>

          {feedback && (
            <p className="auth-feedback" role="alert">
              {feedback}
            </p>
          )}
        </form>

        <div className="auth-verification-recovery">
          <button
            className="auth-resend-button"
            disabled={isResending}
            onClick={() => void handleResendCode()}
            type="button"
          >
            {isResending ? 'Sending…' : 'Resend verification code'}
          </button>
          {resendFeedback && (
            <p className="auth-feedback" role="status">
              {resendFeedback}
            </p>
          )}
        </div>
      </section>
    )
  }

  return (
    <section
      aria-labelledby="auth-form-title"
      className={`auth-form-card${isRegister ? ' auth-register-card' : ''}`}
    >
      <div className="auth-form-heading">
        <h2 id="auth-form-title">{isRegister ? 'Create Account' : 'Sign In'}</h2>
        <p>
          {isRegister
            ? 'Start your free account in just a few steps.'
            : 'Enter your credentials to access your workspace.'}
        </p>
      </div>

      <GoogleAuthButton mode={mode} onClick={handleGoogleAuth} />
      <div aria-hidden="true" className="auth-divider"><span>or</span></div>

      <form className="auth-form" noValidate onSubmit={handleSubmit}>
        {isRegister && (
          <>
            <div className="auth-name-row">
              <AuthInput
                autoComplete="given-name"
                error={errors.firstName}
                icon={<UserRound size={17} />}
                id="auth-first-name"
                label="First Name"
                name="firstName"
                onChange={(value) => updateField('firstName', value)}
                placeholder="First name"
                value={firstName}
              />
              <AuthInput
                autoComplete="family-name"
                error={errors.lastName}
                icon={<UserRound size={17} />}
                id="auth-last-name"
                label="Last Name"
                name="lastName"
                onChange={(value) => updateField('lastName', value)}
                placeholder="Last name"
                value={lastName}
              />
            </div>
            <AuthInput
              autoComplete="username"
              error={errors.username}
              icon={<AtSign size={17} />}
              id="auth-username"
              label="Username"
              name="username"
              onChange={(value) => updateField('username', value)}
              placeholder="john.doe"
              value={username}
            />
          </>
        )}

        <AuthInput
          autoComplete="email"
          error={errors.email}
          icon={<Mail size={17} />}
          id="auth-email"
          label="Email Address"
          name="email"
          onChange={(value) => updateField('email', value)}
          placeholder="you@company.com"
          type="email"
          value={email}
        />

        <PasswordInput
          error={errors.password}
          isRegister={isRegister}
          onChange={(value) => updateField('password', value)}
          value={password}
        />

        {isRegister ? (
          <div className="auth-terms-field">
            <label className="auth-checkbox-label">
              <input
                checked={acceptedTerms}
                onChange={(event) => {
                  setAcceptedTerms(event.target.checked)
                  setErrors((current) => ({ ...current, terms: undefined }))
                  setFeedback('')
                }}
                type="checkbox"
              />
              <span className="auth-legal">
                I agree to the <a href="#terms-of-service">Terms of Service</a> and{' '}
                <a href="#privacy-policy">Privacy Policy</a>
              </span>
            </label>
            {errors.terms && <p className="auth-field-error">{errors.terms}</p>}
            <div id="clerk-captcha" />
          </div>
        ) : (
          <div className="auth-form-options">
            <label className="auth-checkbox-label">
              <input
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
                type="checkbox"
              />
              Remember me
            </label>
            <button
              className="auth-forgot"
              onClick={() => setFeedback('Password recovery is not available yet.')}
              type="button"
            >
              Forgot password?
            </button>
          </div>
        )}

        <button className="auth-submit" disabled={isPending} type="submit">
          {isPending
            ? 'Please wait…'
            : isRegister
              ? 'Create Account'
              : 'Sign In'}
          {!isPending && <ArrowRight aria-hidden="true" size={17} />}
        </button>

        {feedback && (
          <p
            className="auth-feedback"
            role={
              !isRegister && feedback.startsWith('Password recovery')
                ? 'status'
                : 'alert'
            }
          >
            {feedback}
          </p>
        )}
      </form>

      <p className="auth-switch">
        {isRegister ? 'Already have an account?' : "Don't have an account?"}
        <Link to={switchUrl}>
          {isRegister ? 'Sign In' : 'Register'}
        </Link>
      </p>
    </section>
  )
}

export default ClerkAuthFormCard
