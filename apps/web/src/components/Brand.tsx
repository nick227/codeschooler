import { Link } from 'react-router-dom'

export function Brand() {
  return (
    <Link className="brand" to="/" aria-label="CodeSchooler home">
      <span>codeschooler<span className="brand-period" aria-hidden="true">.</span></span>
    </Link>
  )
}
