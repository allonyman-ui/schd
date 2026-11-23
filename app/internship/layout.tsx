import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'תכנון ימי חופשה בהתמחות',
  description: 'ימי חופשה, ימי מחלה וימי עבודה שנשארו בהתמחות',
}

export default function InternshipLayout({ children }: { children: React.ReactNode }) {
  return children
}
