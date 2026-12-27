import { createFileRoute } from '@tanstack/react-router'
import { LegalDoc } from '../components/LegalDoc'
import { LEGAL_READY, TERMS_SOURCE } from '../lib/legal'
import { TERMS_TITLE, usePageTitle } from '../lib/pageTitle'
import { NotReady } from '../components/NotReady'

export const Route = createFileRoute('/terms')({
  component: function TermsPage() {
    usePageTitle(TERMS_TITLE)
    return LEGAL_READY ? <LegalDoc source={TERMS_SOURCE} /> : <NotReady what="Terms of use" />
  },
})
