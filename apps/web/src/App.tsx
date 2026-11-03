import { AppProvider } from './app/AppProvider';
import { AppLayout } from './app/AppLayout';
import { Router } from './app/router';
export function App() {
  return <AppProvider><Router><AppLayout /></Router></AppProvider>;
}
