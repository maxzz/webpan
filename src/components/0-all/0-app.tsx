import { Toaster } from '@/ui/shadcn/sonner';
import { AllDialogs } from './1-globals';
import { AppPages } from '../5-welcome';
import { Header } from '../1-header';
import { MainBody } from '../2-main';
import { Section3_StatusBar } from '../3-footer';
import { DropItDoc, doSetFilesFrom_Dnd_Atom } from '../2-main/editor';

export function App() {
    return (<>
        <Toaster />
        <AllDialogs />
        <DropItDoc doSetFilesFromDropAtom={doSetFilesFrom_Dnd_Atom} />

        <AppPages>
            <main className="h-dvh overflow-hidden text-xs bg-background grid grid-rows-[auto_minmax(0,1fr)_auto]">
                <Header />
                <MainBody />
                <Section3_StatusBar />
            </main>
        </AppPages>
    </>);
}
