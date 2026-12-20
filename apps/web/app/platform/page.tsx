import { redirect } from 'next/navigation';

/** La console s'ouvre sur la liste des tenants. */
export default function PlatformIndexPage() {
  redirect('/platform/tenants');
}
