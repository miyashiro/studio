
import type { SVGProps } from 'react';

export function Horse(props: SVGProps<SVGSVGElement>) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            {...props}
        >
            <path d="M3.5 21h17" />
            <path d="M5.5 21v-2.2c0-.9.4-1.8 1-2.4l1-1.2c.6-.7 1-1.6 1-2.6v-2.3c0-.6.3-1.1.8-1.4l2.1-1.1c.5-.3 1.1-.3 1.6 0l2.1 1.1c.5.3.8.9.8 1.4v2.3c0 1.1.4 2 1 2.6l1 1.2c.6.6 1 1.5 1 2.4V21" />
            <path d="M9.5 12.5c0-2-1.5-3.5-3-3.5" />
            <path d="M14.5 12.5c0-2 1.5-3.5 3-3.5" />
            <path d="m10 14 1 1 1-1" />
        </svg>
    )
}
