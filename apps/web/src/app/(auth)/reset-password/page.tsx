import { ResetPasswordScreen } from '../../../features/auth';
import { placeholderMetadata } from '../../_components/placeholder';

export const generateMetadata = placeholderMetadata('auth.resetPassword.title');

export default async function ResetPasswordPage({ searchParams }: PageProps<'/reset-password'>) {
  const { confirmed } = await searchParams;
  return <ResetPasswordScreen confirmed={confirmed} />;
}
