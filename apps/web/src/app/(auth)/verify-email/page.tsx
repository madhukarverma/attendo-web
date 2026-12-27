import { VerifyEmailScreen } from '../../../features/auth';
import { placeholderMetadata } from '../../_components/placeholder';

export const generateMetadata = placeholderMetadata('auth.verifyEmail.title');

export default async function VerifyEmailPage({ searchParams }: PageProps<'/verify-email'>) {
  const { again } = await searchParams;
  return <VerifyEmailScreen again={again} />;
}
