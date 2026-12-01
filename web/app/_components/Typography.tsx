import type { TypographyProps, TypographyVariant } from "@/lib/types";

const variantStyles: Record<TypographyVariant, string> = {
  h1: "text-3xl leading-tight font-bold tracking-tight text-app-text md:text-4xl",
  h2: "text-2xl leading-tight font-bold tracking-tight text-app-text",
  h3: "text-xl leading-snug font-semibold tracking-tight text-app-text",
  h4: "text-lg leading-snug font-semibold text-app-text",
  h5: "text-base leading-6 font-semibold text-app-text",
  h6: "text-sm leading-5 font-semibold text-app-text",
  p: "text-sm leading-5 font-normal text-app-muted",
  span: "text-[inherit] leading-[inherit] font-[inherit]",
};

export default function Typography({
  variant,
  className,
  ...props
}: TypographyProps) {
  const Element = variant;
  const classes = className
    ? `${variantStyles[variant]} ${className}`
    : variantStyles[variant];

  return <Element className={classes} {...props} />;
}
