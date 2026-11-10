import { Redirect } from 'expo-router';
import { useApp } from '../src/state/AppData';

export default function Index() {
  const { data } = useApp();
  return <Redirect href={data.profile ? '/today' : '/welcome'} />;
}
