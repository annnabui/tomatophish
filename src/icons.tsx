// Icons exported from the Figma file. Paths are unchanged; color comes from
// `currentColor` so each icon picks up its text color token.
import type { CSSProperties } from "react";

type P = { size?: number; style?: CSSProperties; className?: string };
const s = { strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, stroke: "currentColor" };

export const ArrowIcon = ({ size = 18, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 18 18" fill="none" aria-hidden {...p}>
    <path d="M3.75 9H14.25M9.75 13.5L14.25 9L9.75 4.5" {...s} />
  </svg>
);
export const ChevronRightIcon = ({ size = 18, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 18 18" fill="none" aria-hidden {...p}>
    <path d="M6.75 13.5L11.25 9L6.75 4.5" {...s} />
  </svg>
);
export const ChevronDownIcon = ({ size = 18, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 18 18" fill="none" aria-hidden {...p}>
    <path d="M4.5 6.75L9 11.25L13.5 6.75" {...s} />
  </svg>
);
export const ChevronUpIcon = ({ size = 18, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 18 18" fill="none" aria-hidden {...p}>
    <path d="M13.5 11.25L9 6.75L4.5 11.25" {...s} />
  </svg>
);
export const SearchIcon = ({ size = 18, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 18 18" fill="none" aria-hidden {...p}>
    <path d="M14.25 8.25C14.25 11.5637 11.5637 14.25 8.25 14.25C4.93629 14.25 2.25 11.5637 2.25 8.25C2.25 4.93629 4.93629 2.25 8.25 2.25C11.5637 2.25 14.25 4.93629 14.25 8.25Z" {...s} />
    <path d="M15.75 15.75L12.525 12.525" {...s} />
  </svg>
);
export const ImageIcon = ({ size = 28, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden {...p}>
    <path d="M5.83333 3.5H22.1667C23.4553 3.5 24.5 4.54467 24.5 5.83333V22.1667C24.5 23.4553 23.4553 24.5 22.1667 24.5H5.83333C4.54467 24.5 3.5 23.4553 3.5 22.1667V5.83333C3.5 4.54467 4.54467 3.5 5.83333 3.5Z" strokeWidth={1.5} stroke="currentColor" />
    <path d="M12.8333 10.5C12.8333 11.7886 11.7887 12.8333 10.5 12.8333C9.21133 12.8333 8.16666 11.7886 8.16666 10.5C8.16666 9.21129 9.21133 8.16663 10.5 8.16663C11.7887 8.16663 12.8333 9.21129 12.8333 10.5Z" strokeWidth={1.5} stroke="currentColor" />
    <path d="M24.5 17.5L20.8833 13.8833C20.4472 13.4558 19.8608 13.2163 19.25 13.2163C18.6392 13.2163 18.0528 13.4558 17.6167 13.8833L7 24.5" strokeWidth={1.5} strokeLinecap="round" stroke="currentColor" />
  </svg>
);
export const CheckIcon = ({ size = 12, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 12 12" fill="none" aria-hidden {...p}>
    <path d="M10 3L4.5 8.5L2 6" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" stroke="currentColor" />
  </svg>
);
export const QrIcon = ({ size = 40, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden {...p}>
    <path d="M6.66667 5H15C15.9205 5 16.6667 5.74619 16.6667 6.66667V15C16.6667 15.9205 15.9205 16.6667 15 16.6667H6.66667C5.74619 16.6667 5 15.9205 5 15V6.66667C5 5.74619 5.74619 5 6.66667 5Z" strokeWidth={1.5} stroke="currentColor" />
    <path d="M25 5H33.3333C34.2538 5 35 5.74619 35 6.66667V15C35 15.9205 34.2538 16.6667 33.3333 16.6667H25C24.0795 16.6667 23.3333 15.9205 23.3333 15V6.66667C23.3333 5.74619 24.0795 5 25 5Z" strokeWidth={1.5} stroke="currentColor" />
    <path d="M6.66667 23.3333H15C15.9205 23.3333 16.6667 24.0794 16.6667 24.9999V33.3333C16.6667 34.2537 15.9205 34.9999 15 34.9999H6.66667C5.74619 34.9999 5 34.2537 5 33.3333V24.9999C5 24.0794 5.74619 23.3333 6.66667 23.3333Z" strokeWidth={1.5} stroke="currentColor" />
    <path d="M23.3333 33.3333H26.6667M33.3333 23.3333V26.6666M23.3333 23.3333H28.3333V28.3333H23.3333V23.3333ZM30 29.9999H35V34.9999H30V29.9999Z" strokeWidth={1.5} strokeLinecap="round" stroke="currentColor" />
  </svg>
);
export const MinusIcon = ({ size = 18, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 18 18" fill="none" aria-hidden {...p}>
    <path d="M3.75 9H14.25" strokeWidth={2} strokeLinecap="round" stroke="currentColor" />
  </svg>
);
export const PlusIcon = ({ size = 18, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 18 18" fill="none" aria-hidden {...p}>
    <path d="M3.75 9H14.25M9 3.75V14.25" strokeWidth={2} strokeLinecap="round" stroke="currentColor" />
  </svg>
);
export const TrashIcon = ({ size = 18, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 18 18" fill="none" aria-hidden {...p}>
    <path d="M2.25 4.5H15.75M6 4.5V3H12V4.5M14.25 4.5L13.5 15H4.5L3.75 4.5" {...s} />
  </svg>
);
export const ToastCheckIcon = ({ size = 14, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 14 14" fill="none" aria-hidden {...p}>
    <path d="M11.6668 3.5L5.25016 9.91667L2.3335 7" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" stroke="currentColor" />
  </svg>
);
export const FairsIcon = ({ size = 22, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 22 22" fill="none" aria-hidden {...p}>
    <path d="M4.58333 3.66669H17.4167C18.4292 3.66669 19.25 4.4875 19.25 5.50002V18.3334C19.25 19.3459 18.4292 20.1667 17.4167 20.1667H4.58333C3.57081 20.1667 2.75 19.3459 2.75 18.3334V5.50002C2.75 4.4875 3.57081 3.66669 4.58333 3.66669Z" strokeWidth={2} stroke="currentColor" />
    <path d="M14.6667 1.83331V5.49998M7.33333 1.83331V5.49998M2.75 9.16665H19.25" strokeWidth={2} strokeLinecap="round" stroke="currentColor" />
  </svg>
);
export const SellIcon = ({ size = 22, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 22 22" fill="none" aria-hidden {...p}>
    <path d="M5.5 1.83331L2.75 5.49998V18.3333C2.75 18.8195 2.94315 19.2859 3.28697 19.6297C3.63079 19.9735 4.0971 20.1666 4.58333 20.1666H17.4167C17.9029 20.1666 18.3692 19.9735 18.713 19.6297C19.0568 19.2859 19.25 18.8195 19.25 18.3333V5.49998L16.5 1.83331H5.5Z" {...s} />
    <path d="M2.75 5.5H19.25" {...s} />
    <path d="M14.6667 9.16669C14.6667 10.1391 14.2804 11.0718 13.5927 11.7594C12.9051 12.447 11.9725 12.8334 11 12.8334C10.0275 12.8334 9.09492 12.447 8.40729 11.7594C7.71965 11.0718 7.33334 10.1391 7.33334 9.16669" {...s} />
  </svg>
);
export const LogIcon = ({ size = 22, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 22 22" fill="none" aria-hidden {...p}>
    <path d="M7.33333 5.5H19.25M7.33333 11H19.25M7.33333 16.5H19.25M2.75 5.5H2.75917M2.75 11H2.75917M2.75 16.5H2.75917" {...s} />
  </svg>
);
