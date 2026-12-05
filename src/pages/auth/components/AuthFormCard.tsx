import { ArrowRight, AtSign, Mail, UserRound } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { useAppDispatch, useAppStore } from '@/app/hooks'
import {
  authApi,
  useLoginMutation,
  useRegisterMutation,
  useResendVerificationMutation,
} from '@/features/auth/authApi'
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
type FormErrors = Partial<Record<FormField, string>>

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
    .max(128, 'Password must be 128 characters or fewer.')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).+$/,
      'Include an uppercase letter, a lowercase letter, and a number.',
    ),
})

const registerFields = new Set<FormField>([
  'firstName',
  'lastName',
  'username',
  'email',
  'password',
])

function getRegisterError(error: unknown): {
  message: string
  fields?: FormErrors
  needsVerificationRecovery?: boolean
} {
  if (typeof error !== 'object' || error === null || !('status' in error)) {
    return { message: 'Unable to connect. Check your internet connection and try again.' }
  }

  const { status, data } = error as { status: unknown; data?: unknown }
  if (status === 400) {
    const body =
      typeof data === 'object' && data !== null
        ? (data as { errors?: unknown })
        : undefined
    const validationErrors =
      typeof body?.errors === 'object' && body.errors !== null
        ? (body.errors as Record<string, unknown>)
        : {}
    const fields: FormErrors = {}
    for (const [field, message] of Object.entries(validationErrors)) {
      if (registerFields.has(field as FormField) && typeof message === 'string') {
        fields[field as FormField] = message
      }
    }
    return Object.keys(fields).length > 0
      ? { message: 'Please correct the highlighted fields.', fields }
      : { message: 'Please review your registration details and try again.' }
  }
  if (status === 409) {
    return {
      message: 'This username or email may already be registered. Try signing in or use different details.',
    }
  }
  if (status === 429) {
    return { message: 'Too many requests. Please wait a moment before trying again.' }
  }
  if (status === 502) {
    return {
      message: "Your account may have been created, but we couldn't deliver the verification email. You can request a new verification email.",
      needsVerificationRecovery: true,
    }
  }
  if (status === 503) {
    return {
      message: 'Registration is temporarily unavailable. Please try again later.',
    }
  }
  if (status === 'FETCH_ERROR' || status === 'TIMEOUT_ERROR') {
    return { message: 'Unable to connect. Check your internet connection and try again.' }
  }
  return { message: 'Unable to complete registration right now. Please try again.' }
}

function getResendError(error: unknown): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'status' in error &&
    (error.status === 'FETCH_ERROR' || error.status === 'TIMEOUT_ERROR')
  ) {
    return 'Unable to connect. Check your internet connection and try again.'
  }
  return 'We could not process that request right now. Please try again later.'
}

function getLoginError(error: unknown): { message: string; fields?: FormErrors } {
  if (typeof error !== 'object' || error === null || !('status' in error)) {
    return { message: 'Unable to sign in right now. Please try again.' }
  }

  const { status, data } = error as { status: unknown; data?: unknown }
  if (status === 400) {
    const body =
      typeof data === 'object' && data !== null
        ? (data as { errors?: unknown })
        : undefined
    const validationErrors =
      typeof body?.errors === 'object' && body.errors !== null
        ? (body.errors as Record<string, unknown>)
        : {}
    const fields: FormErrors = {}
    if (typeof validationErrors.email === 'string') {
      fields.email = validationErrors.email
    }
    if (typeof validationErrors.password === 'string') {
      fields.password = validationErrors.password
    }
    return Object.keys(fields).length > 0
      ? { message: 'Please correct the highlighted fields.', fields }
      : { message: 'Please check your email and password and try again.' }
  }
  if (status === 401) {
    return { message: 'Invalid email or password. Please try again.' }
  }
  if (status === 429) {
    return { message: 'Too many sign-in attempts. Please wait a moment and try again.' }
  }
  if (status === 503) {
    return {
      message: 'The authentication service is temporarily unavailable. Please try again shortly.',
    }
  }
  if (status === 'FETCH_ERROR' || status === 'TIMEOUT_ERROR') {
    return { message: 'Unable to connect. Check your internet connection and try again.' }
  }
  return { message: 'Unable to sign in right now. Please try again.' }
}

interface AuthFormCardProps {
  mode: AuthMode
}

function AuthFormCard({ mode }: AuthFormCardProps) {
  const isRegister = mode === 'register'
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const store = useAppStore()
  const [login, { isLoading: isLoginPending, reset: resetLogin }] = useLoginMutation()
  const [
    register,
    { isLoading: isRegisterPending, reset: resetRegister },
  ] = useRegisterMutation()
  const [
    resendVerification,
    { isLoading: isResendPending, reset: resetResendVerification },
  ] = useResendVerificationMutation()
  const submitLocked = useRef(false)
  const resendLocked = useRef(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [errors, setErrors] = useState<FormErrors>({})
  const [feedback, setFeedback] = useState('')
  const [registrationComplete, setRegistrationComplete] = useState(false)
  const [verificationEmail, setVerificationEmail] = useState('')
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

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submitLocked.current) return
    const nextErrors = validate()
    setErrors(nextErrors)
    setFeedback('')
    setResendFeedback('')

    if (Object.keys(nextErrors).length > 0) {
      return
    }

    if (isRegister) {
      const request = { username, firstName, lastName, email, password }
      submitLocked.current = true
      try {
        await register(request).unwrap()
        setVerificationEmail(email)
        setRegistrationComplete(true)
      } catch (error) {
        const registrationError = getRegisterError(error)
        setErrors((current) => ({ ...current, ...registrationError.fields }))
        setFeedback(registrationError.message)
        if (registrationError.needsVerificationRecovery) {
          setVerificationEmail(email)
        }
      } finally {
        resetRegister()
        setPassword('')
        submitLocked.current = false
      }
      return
    }

    submitLocked.current = true
    try {
      await login({ email: email.trim(), password }).unwrap()
      try {
        await dispatch(
          authApi.endpoints.getCurrentUser.initiate(undefined, {
            forceRefetch: true,
            subscribe: false,
          }),
        ).unwrap()
      } catch {
        if (store.getState().auth.status === 'unauthenticated') {
          setFeedback('Unable to complete sign in. Please try again.')
          return
        }
      }
      navigate('/dashboard', { replace: true })
    } catch (error) {
      const loginError = getLoginError(error)
      setErrors((current) => ({ ...current, ...loginError.fields }))
      setFeedback(loginError.message)
    } finally {
      resetLogin()
      setPassword('')
      submitLocked.current = false
    }
  }

  const updateField = (field: FormField, value: string) => {
    if (field === 'firstName') setFirstName(value)
    if (field === 'lastName') setLastName(value)
    if (field === 'username') setUsername(value)
    if (field === 'email') setEmail(value)
    if (field === 'password') setPassword(value)
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }))
    setFeedback('')
  }

  const handleResendVerification = async () => {
    if (resendLocked.current || !verificationEmail) return
    resendLocked.current = true
    setResendFeedback('')
    try {
      await resendVerification({ email: verificationEmail }).unwrap()
      setResendFeedback(
        'If the account exists and requires verification, a verification email may be sent.',
      )
    } catch (error) {
      setResendFeedback(getResendError(error))
    } finally {
      resetResendVerification()
      resendLocked.current = false
    }
  }

  if (registrationComplete) {
    return (
      <section aria-labelledby="auth-form-title" className="auth-form-card auth-register-card">
        <div className="auth-form-heading">
          <h2 id="auth-form-title">Check your email</h2>
          <p>Your account was created and needs email verification before you can sign in.</p>
        </div>
        <div className="auth-registration-success" role="status">
          <p>
            We sent a verification message to <strong>{verificationEmail}</strong>. Verify
            your email before signing in.
          </p>
          <Link className="auth-submit auth-success-link" to="/login">
            Continue to Sign In
            <ArrowRight aria-hidden="true" size={17} />
          </Link>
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

      <GoogleAuthButton mode={mode} />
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

        <button
          className="auth-submit"
          disabled={isRegister ? isRegisterPending : isLoginPending}
          type="submit"
        >
          {(isRegister ? isRegisterPending : isLoginPending)
            ? 'Please wait…'
            : isRegister
              ? 'Create Account'
              : 'Sign In'}
          {!(isRegister ? isRegisterPending : isLoginPending) && (
            <ArrowRight aria-hidden="true" size={17} />
          )}
        </button>

        {feedback && !verificationEmail && (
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

      {isRegister && verificationEmail && (
        <div className="auth-verification-recovery">
          <p className="auth-feedback" role="alert">
            {feedback ||
              "Your account may have been created, but we couldn't deliver the verification email. You can request a new verification email."}
          </p>
          <p>
            Verification email for <strong>{verificationEmail}</strong>
          </p>
          <button
            className="auth-resend-button"
            disabled={isResendPending}
            onClick={() => void handleResendVerification()}
            type="button"
          >
            {isResendPending ? 'Sending…' : 'Resend verification email'}
          </button>
          {resendFeedback && (
            <p
              className="auth-feedback"
              role={resendFeedback.startsWith('If the account') ? 'status' : 'alert'}
            >
              {resendFeedback}
            </p>
          )}
        </div>
      )}

      <p className="auth-switch">
        {isRegister ? 'Already have an account?' : "Don't have an account?"}
        <Link to={isRegister ? '/login' : '/register'}>
          {isRegister ? 'Sign In' : 'Register'}
        </Link>
      </p>
    </section>
  )
}

export default AuthFormCard
