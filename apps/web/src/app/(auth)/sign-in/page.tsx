import { SignInScreen } from '../../../features/auth';
import { placeholderMetadata } from '../../_components/placeholder';

export const generateMetadata = placeholderMetadata('auth.signIn.title');

export default async function SignInPage({ searchParams }: PageProps<'/sign-in'>) {
  const { next, error } = await searchParams;
  return <SignInScreen next={next} error={error} />;
}
