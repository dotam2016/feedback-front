import { Label } from '@/components/ui/label'

interface FormFieldProps {
  label: string
  htmlFor: string
  labelClassName?: string
  children: React.ReactNode
}

export function FormField({ label, htmlFor, labelClassName, children }: FormFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={htmlFor} className={labelClassName}>
        {label}
      </Label>
      {children}
    </div>
  )
}
