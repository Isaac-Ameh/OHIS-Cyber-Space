import { LegalDocumentView } from '../components/LegalDocumentView';
import { useApp } from '../context/AppContext';

export function PrivacyPolicyPage() {
  const { legalDocuments } = useApp();
  return <LegalDocumentView kind="privacy" doc={legalDocuments.privacy} />;
}
