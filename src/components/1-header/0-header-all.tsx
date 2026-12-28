import { useAtomValue, useSetAtom } from "jotai";
import { useSnapshot } from "valtio";
import { Download, ListOrdered } from "lucide-react";
import { Button } from "@/ui/shadcn/button";
import { IconLight, IconDark, IconOptionsCog6Tooth } from "@/ui/icons/normal";
import { appSettings } from "@/store/1-ui-settings";

import { MainPage, navigateToPageAtom } from "@/components/5-welcome/a-ui-app-page";
import { AppLogo } from "@/components/5-welcome/2-app-logo";
import { AppMenu } from "./1-app-menu";
import { isOpenOptionsDialogAtom } from "@/components/4-dialogs/8-3-options/9-types-options";
import { activeDocumentAtom, activeSequenceAtom } from "@/components/2-main/editor/1-store/0-documents-atoms";
import { openExportDialogAtom } from "@/components/4-dialogs/9-export/export-state/0-export-atoms";
import { hasFrameSetAtom, isOpenFramesInfoDialogAtom } from "@/components/4-dialogs/10-frames-info/1-frames-info-atoms";
import { isThemeDark, toggleTheme } from "@/utils/theme-utils";

export function Header() {
    const navigate = useSetAtom(navigateToPageAtom);

    return (
        <header className="px-3 py-0.5 bg-background border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-0.5">
                <button
                    className="-ml-1 px-1 py-0.5 hover:bg-muted rounded flex items-center cursor-pointer"
                    onClick={() => navigate(MainPage.welcome)}
                    title="Welcome page"
                    type="button"
                >
                    <AppLogo className="size-4" />
                </button>

                <AppMenu />
            </div>

            <div className="flex items-center gap-1">
                <ButtonFramesInfo />
                <ButtonExport />
                <ButtonOptions />
                <ButtonThemeToggle />
            </div>
        </header>
    );
}

/** Only shown when the active file is open as a set of frames. */
function ButtonFramesInfo() {
    const hasFrameSet = useAtomValue(hasFrameSetAtom);
    const setIsOpen = useSetAtom(isOpenFramesInfoDialogAtom);
    if (!hasFrameSet) {
        return null;
    }

    return (
        <Button className="size-6 rounded" variant="ghost" size="icon" onClick={() => setIsOpen(true)} title="Frames information" type="button">
            <ListOrdered className="size-3.5 stroke-[1.5px]" />
        </Button>
    );
}

function ButtonExport() {
    const doc = useAtomValue(activeDocumentAtom);
    const sequence = useAtomValue(activeSequenceAtom);
    const openExport = useSetAtom(openExportDialogAtom);

    const frameCount = sequence?.frames.length ?? 0;
    const disabled = !!doc?.fallbackUrl || frameCount === 0;

    return (
        <Button className="size-6 rounded" variant="ghost" size="icon" title="Export" disabled={disabled} onClick={() => openExport()}>
            <Download className="size-3.5 stroke-[1.5px]" />
        </Button>
    );
}

function ButtonOptions() {
    const setIsOpen = useSetAtom(isOpenOptionsDialogAtom);

    return (
        <Button className="size-6 rounded" variant="ghost" size="icon" onClick={() => setIsOpen(true)} title="Options" type="button">
            <IconOptionsCog6Tooth className="size-3.5 stroke-[1.5px]" />
        </Button>
    );
}

function ButtonThemeToggle() {
    const { theme } = useSnapshot(appSettings);
    const isDark = isThemeDark(theme);

    return (
        <Button className="size-6 rounded" variant="ghost" size="icon" onClick={() => toggleTheme(theme)} title={isDark ? "Switch to light mode" : "Switch to dark mode"} type="button">
            {isDark
                ? <IconLight className="size-3" />
                : <IconDark className="size-3" />
            }
        </Button>
    );
}
