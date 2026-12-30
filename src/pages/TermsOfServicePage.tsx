import { LegalDocumentView } from '../components/LegalDocumentView';
import { useApp } from '../context/AppContext';

export function TermsOfServicePage() {
  const { legalDocuments } = useApp();
  return <LegalDocumentView kind="terms" doc={legalDocuments.terms} />;
}
