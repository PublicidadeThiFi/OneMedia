import { PublicMediaKit } from '../components/mediakit/PublicMediaKit';

export default function MidiaKitPublico() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token') || params.get('t') || undefined;

  return <PublicMediaKit token={token} />;
}
