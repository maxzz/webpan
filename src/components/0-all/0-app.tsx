import { Toaster } from '@/ui/shadcn/sonner';
import { AllDialogs } from './1-globals';
import { AppPages } from '../5-welcome';
import { AppMenu, Header } from '../1-header';
import { MainBody } from '../2-main';
import { Section3_StatusBar } from '../3-footer';
import { DropItDoc, doSetFilesFrom_Dnd_Atom } from '../2-main/editor';

export function App() {
    return (<>
        <Toaster />
        <AllDialogs />
        <DropItDoc doSetFilesFromDropAtom={doSetFilesFrom_Dnd_Atom} />

        <AppPages>
            <main className="min-h-screen text-xs bg-background grid grid-rows-[auto_auto_1fr_auto]">
                <Header />
                <AppMenu />
                <MainBody />
                <Section3_StatusBar />
            </main>
        </AppPages>
    </>);
}
