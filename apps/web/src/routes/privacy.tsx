import { createFileRoute } from '@tanstack/react-router'
import { LegalDoc } from '../components/LegalDoc'
import { LEGAL_READY, PRIVACY_SOURCE } from '../lib/legal'
import { PRIVACY_TITLE, usePageTitle } from '../lib/pageTitle'
import { NotReady } from '../components/NotReady'

export const Route = createFileRoute('/privacy')({
  component: function PrivacyPage() {
    usePageTitle(PRIVACY_TITLE)
    return LEGAL_READY ? <LegalDoc source={PRIVACY_SOURCE} /> : <NotReady what="Privacy policy" />
  },
})
