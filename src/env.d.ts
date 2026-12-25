type VersionPage<Props> = (props: Props) => unknown;

// `#primary` and `#alternate` are resolved in astro.config.ts from the choice in site.config.ts.
declare module '#primary/Home.astro' {
  const page: VersionPage<import('./shared/contract.ts').HomeProps>;
  export default page;
}
declare module '#primary/CaseStudy.astro' {
  const page: VersionPage<import('./shared/contract.ts').CaseStudyProps>;
  export default page;
}
declare module '#primary/NotFound.astro' {
  const page: VersionPage<import('./shared/contract.ts').NotFoundProps>;
  export default page;
}
declare module '#alternate/Home.astro' {
  const page: VersionPage<import('./shared/contract.ts').HomeProps>;
  export default page;
}
declare module '#alternate/CaseStudy.astro' {
  const page: VersionPage<import('./shared/contract.ts').CaseStudyProps>;
  export default page;
}
