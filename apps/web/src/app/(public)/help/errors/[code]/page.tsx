import {
  HelpErrorPage,
  helpErrorMetadata,
  helpErrorParams,
} from '../../../../../features/public-site';

// One page per error code in use (spec 17), built at build time; any other code is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return helpErrorParams();
}

export async function generateMetadata({ params }: PageProps<'/help/errors/[code]'>) {
  const { code } = await params;
  return helpErrorMetadata(code);
}

export default async function Page({ params }: PageProps<'/help/errors/[code]'>) {
  const { code } = await params;
  return <HelpErrorPage code={code} />;
}
