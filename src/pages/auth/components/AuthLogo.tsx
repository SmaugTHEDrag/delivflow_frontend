import { Link } from 'react-router-dom'

function AuthLogo() {
  return (
    <Link aria-label="DelivFlow home" className="auth-logo" to="/">
      <img src="/logo_in_UI.webp" alt="" className="auth-logo-image" />
    </Link>
  )
}

export default AuthLogo
