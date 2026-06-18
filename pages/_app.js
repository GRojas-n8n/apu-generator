import '@/styles/globals.css'
import { useEffect } from 'react'
import { fetchAndApplyBranding } from '@/lib/whitelabel'

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api'

export default function App({ Component, pageProps }) {
  useEffect(() => {
    fetchAndApplyBranding(API_BASE)
  }, [])

  return <Component {...pageProps} />
}
