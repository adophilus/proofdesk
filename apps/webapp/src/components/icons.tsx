interface IconProps {
	className?: string;
}

function base(className?: string) {
	return {
		viewBox: "0 0 24 24",
		fill: "none",
		stroke: "currentColor",
		strokeWidth: 2,
		strokeLinecap: "round" as const,
		strokeLinejoin: "round" as const,
		className: className ?? "size-4 shrink-0",
		"aria-hidden": true,
	};
}

export const SearchIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<circle cx={11} cy={11} r={7} />
		<path d="m21 21-4.3-4.3" />
	</svg>
);

export const CartIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="M5 8h14l-1.2 11a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8Z" />
		<path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10" />
	</svg>
);

export const UserIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<circle cx={12} cy={8} r={4} />
		<path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
	</svg>
);

export const PinIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Z" />
		<circle cx={12} cy={10} r={2.5} />
	</svg>
);

export const ShieldIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="M12 2.5 4.5 5.5v6c0 4.7 3.2 8 7.5 10 4.3-2 7.5-5.3 7.5-10v-6L12 2.5Z" />
		<path d="m9 11.5 2.2 2.2L15.5 9" />
	</svg>
);

export const RefreshIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="M20 11a8 8 0 0 0-14.9-3M4 13a8 8 0 0 0 14.9 3" />
		<path d="M4 4v4h4M20 20v-4h-4" />
	</svg>
);

export const SwapIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="M16 3.5 20.5 8 16 12.5" />
		<path d="M20.5 8H7a3.5 3.5 0 0 0-3.5 3.5" />
		<path d="m8 20.5-4.5-4.5L8 11.5" />
		<path d="M3.5 16H17a3.5 3.5 0 0 0 3.5-3.5" />
	</svg>
);

export const TruckIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="M2.5 6h11v11h-11zM13.5 10h4l3 3.5V17h-7" />
		<circle cx={6.5} cy={17.5} r={2} />
		<circle cx={16.5} cy={17.5} r={2} />
	</svg>
);

export const LockIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<rect x={5} y={11} width={14} height={9.5} rx={2.5} />
		<path d="M8 11V7.5a4 4 0 0 1 8 0V11" />
	</svg>
);

export const SparkIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="M12 3c.6 3.6 2.4 5.4 6 6-3.6.6-5.4 2.4-6 6-.6-3.6-2.4-5.4-6-6 3.6-.6 5.4-2.4 6-6Z" />
		<path d="M19 14.5c.3 1.8 1.2 2.7 3 3-1.8.3-2.7 1.2-3 3-.3-1.8-1.2-2.7-3-3 1.8-.3 2.7-1.2 3-3Z" />
	</svg>
);

export const BoltIcon = ({ className }: IconProps) => (
	<svg
		{...base(className)}
		fill="currentColor"
		stroke="none"
		aria-hidden="true"
	>
		<path d="M13 2 4.5 13.5H11L9.5 22 19 9.5h-6.5L13 2Z" />
	</svg>
);

export const HeartIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="M12 20.5C6.5 16.5 3 13.3 3 9.5A4.5 4.5 0 0 1 7.5 5c1.8 0 3.4 1 4.5 2.6A5.3 5.3 0 0 1 16.5 5 4.5 4.5 0 0 1 21 9.5c0 3.8-3.5 7-9 11Z" />
	</svg>
);

export const ChevronDownIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="m6 9 6 6 6-6" />
	</svg>
);

export const ChevronRightIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="m9 6 6 6-6 6" />
	</svg>
);

export const ChevronLeftIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="m15 6-6 6 6 6" />
	</svg>
);

export const ArrowRightIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="M3.5 12h17M14 5.5l6.5 6.5L14 18.5" />
	</svg>
);

export const TrashIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="M4 6.5h16M9.5 6V4.5a1.5 1.5 0 0 1 1.5-1.5h2a1.5 1.5 0 0 1 1.5 1.5V6" />
		<path d="M6.5 6.5 7.4 19a2 2 0 0 0 2 1.9h5.2a2 2 0 0 0 2-1.9l.9-12.5" />
		<path d="M10 10.5v6M14 10.5v6" />
	</svg>
);

export const PlusIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="M12 5v14M5 12h14" />
	</svg>
);

export const MinusIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="M5 12h14" />
	</svg>
);

export const CheckIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="m4.5 12.5 5 5L19.5 7" />
	</svg>
);

export const CloseIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="m5.5 5.5 13 13M18.5 5.5l-13 13" />
	</svg>
);

export const MailIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<rect x={3} y={5} width={18} height={14} rx={2.5} />
		<path d="m3.5 7.5 8.5 6 8.5-6" />
	</svg>
);

export const HelpIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<circle cx={12} cy={12} r={9.5} />
		<path d="M9.3 9.2A2.8 2.8 0 0 1 12 7a2.8 2.8 0 0 1 2.7 3.4c-.3 1.4-2.7 1.8-2.7 3.6" />
		<circle cx={12} cy={17.3} r={0.5} fill="currentColor" />
	</svg>
);

export const StarIcon = ({ className }: IconProps) => (
	<svg
		viewBox="0 0 24 24"
		fill="currentColor"
		className={className ?? "size-4 shrink-0"}
		aria-hidden="true"
	>
		<path d="M12 2.6 15 9l7 .7-5.2 4.7 1.5 6.9L12 17.7l-6.3 3.6 1.5-6.9L2 9.7 9 9l3-6.4Z" />
	</svg>
);

export const LogOutIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="M9 21H5.5A1.5 1.5 0 0 1 4 19.5v-15A1.5 1.5 0 0 1 5.5 3H9" />
		<path d="m16 16.5 4.5-4.5L16 7.5" />
		<path d="M20.5 12H9" />
	</svg>
);

export const PackageIcon = ({ className }: IconProps) => (
	<svg {...base(className)} aria-hidden="true">
		<path d="m12 2.5 9 4.5v10l-9 4.5L3 17V7l9-4.5Z" />
		<path d="m3.3 7.3 8.7 4.2 8.7-4.2M12 21.3v-9.8" />
	</svg>
);
