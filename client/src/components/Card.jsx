export default function Card({ children, className = '', padding = 'p-4 sm:p-5', ...props }) {
  return (
    <div className={`pm-card ${padding} ${className}`} {...props}>
      {children}
    </div>
  )
}
