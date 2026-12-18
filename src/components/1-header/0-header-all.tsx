import { useSetAtom } from "jotai";
import { MainPage, APP_NAME, navigateToPageAtom } from "@/components/5-welcome/a-ui-app-page";
import { AppLogo } from "@/components/5-welcome/2-app-logo";
import { ButtonOptions } from "./7-btn-options";
import { ButtonThemeToggle } from "./8-btn-theme-toggle";
import { ExportButtons } from "../2-main/editor/4-ui/3-navigation/1-export-buttons";

export function Header() {
    const navigate = useSetAtom(navigateToPageAtom);

    return (
        <header className="px-3 py-2 bg-background border-b border-border flex items-center justify-between">
            <button
                className="-ml-1 px-1 py-0.5 text-sm font-semibold hover:bg-muted rounded flex items-center gap-2 cursor-pointer"
                onClick={() => navigate(MainPage.welcome)}
                title="Show the Welcome page"
                type="button"
            >
                <AppLogo className="size-6" />
                {APP_NAME}
            </button>

            <div className="flex items-center gap-2">
            <ExportButtons />
                <ButtonOptions />
                <ButtonThemeToggle />
            </div>
        </header>
    );
}
