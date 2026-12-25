export type Breadcrumb = {
  label: string;
  href?: string;
  current?: boolean;
};

function formatSegment(segment: string): string {
  return segment
    .split("-")
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : word))
    .join(" ");
}

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function generateBreadcrumbs(
  path: string,
  title?: string,
): Breadcrumb[] {
  const segments = path.split("/").filter(Boolean).map(safeDecode);

  if (segments[0] !== "wiki") {
    return segments.map((segment, index) => ({
      label: formatSegment(segment),
      current: index === segments.length - 1,
    }));
  }

  const rest = segments.slice(1);
  if (rest.length === 0) {
    return [{ label: "Wiki", current: true }];
  }

  return [
    { label: "Wiki", href: "/wiki/" },
    ...rest.map((segment, index) => {
      const isLast = index === rest.length - 1;
      return {
        label: isLast && title ? title : formatSegment(segment),
        current: isLast,
      };
    }),
  ];
}
