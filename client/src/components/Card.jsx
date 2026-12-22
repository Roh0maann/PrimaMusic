export default function Card({ children, className = '', padding = 'p-6 sm:p-8', ...props }) {
  return (
    <div className={`pm-card ${padding} ${className}`} {...props}>
      {children}
    </div>
  )
}
