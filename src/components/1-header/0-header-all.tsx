import { useSetAtom } from "jotai";
import { useSnapshot } from "valtio";
import { Button } from "@/ui/shadcn/button";
import { IconSliders, IconLight, IconDark } from "@/ui/icons/normal";
import { appSettings } from "@/store/1-ui-settings";

import { MainPage, navigateToPageAtom } from "@/components/5-welcome/a-ui-app-page";
import { AppLogo } from "@/components/5-welcome/2-app-logo";
import { AppMenu } from "./2-app-menu";
import { ExportButtons } from "../2-main/editor/4-ui/3-navigation/1-export-buttons";
import { isOpenOptionsDialogAtom } from "@/components/4-dialogs/8-3-options/9-types-options";
import { isThemeDark, toggleTheme } from "@/utils/theme-utils";

export function Header() {
    const navigate = useSetAtom(navigateToPageAtom);

    return (
        <header className="px-3 py-2 bg-background border-b border-border flex items-center justify-between">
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

            <div className="flex items-center gap-2">
                <ExportButtons />
                <ButtonOptions />
                <ButtonThemeToggle />
            </div>
        </header>
    );
}

function ButtonOptions() {
    const setIsOpen = useSetAtom(isOpenOptionsDialogAtom);

    return (
        <Button
            className="size-6 rounded"
            variant="ghost"
            size="icon"
            onClick={() => setIsOpen(true)}
            title="Options"
            type="button"
        >
            <IconSliders className="size-3.5" />
        </Button>
    );
}

function ButtonThemeToggle() {
    const { theme } = useSnapshot(appSettings);
    const isDark = isThemeDark(theme);

    return (
        <Button
            className="size-6 rounded"
            variant="ghost"
            size="icon"
            onClick={() => toggleTheme(theme)}
            title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            type="button"
        >
            {isDark
                ? <IconLight className="size-3 stroke-1!" />
                : <IconDark className="size-3 stroke-1!" />
            }
        </Button>
    );
}
