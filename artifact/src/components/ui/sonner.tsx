import { CircleCheck, OctagonX } from 'lucide-react'
import { Toaster as Sonner, type ToasterProps } from 'sonner'

export const Toaster = (props: ToasterProps) => (
  <Sonner theme="dark" icons={{ success: <CircleCheck size={18} />, error: <OctagonX size={18} /> }}
    toastOptions={{ classNames: { description: 'text-sl-silver-muted!' }, style: { background: '#0a1426', border: '1px solid rgba(125,185,255,.35)', borderRadius: 0, color: '#e9f2ff', fontFamily: 'inherit', fontSize: 15 } }} {...props} />
)
