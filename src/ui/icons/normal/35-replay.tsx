import { type HTMLAttributes, type SVGAttributes } from "react";
import { classNames } from "@/utils"; // https://icon-sets.iconify.design/glyphs/replay/

export function IconReplay({ className, title, ...rest }: SVGAttributes<SVGSVGElement> & HTMLAttributes<SVGSVGElement>) {
    return (
        <svg className={classNames("fill-none stroke-current stroke-[5]", className)} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 80 80" {...rest}>
            {title && <title>{title}</title>}
            <path d="M21.414 58.256a22.8 22.8 0 0 0 7.518 5.063l1.17.485A25.869 25.869 0 1 0 14.3 36.963m-.002.017l-.01.09" />
            <path d="M23.404 37.07H6.596c-1.696 0-2.545 2.051-1.346 3.25l7.629 7.629a3 3 0 0 0 4.242 0l7.629-7.629c1.2-1.199.35-3.25-1.346-3.25m26.593 1.174c1.39.758 1.39 2.754 0 3.512l-15.824 8.63c-1.332.728-2.957-.237-2.957-1.755V31.369c0-1.518 1.625-2.483 2.957-1.756z" />
        </svg>
    );
}
