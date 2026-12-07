interface TodayTagProps {
  isSelected?: boolean;
  className?: string;
}

export default function TodayTag({ isSelected = false, className = '' }: TodayTagProps) {
  return (
    <span
      className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 text-[7px] font-extrabold uppercase px-0.5 py-0 leading-none tracking-tight select-none bg-transparent whitespace-nowrap pointer-events-none ${
        isSelected ? 'text-white' : 'text-inherit'
      } ${className}`}
    >
      hoje
    </span>
  );
}
