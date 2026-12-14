// Homepage JSON-LD. Same Organization @id as the solution and article pages.
// Facts are taken from the homepage and footer. No payroll figure, no agent count.
export const CANONICAL = "https://www.kwoter.ai/";

export const homeGraph = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://www.kwoter.ai/#org",
      name: "Kwoter AI",
      url: "https://www.kwoter.ai/",
      logo: "https://www.kwoter.ai/media/kwoter-mark.png",
      description:
        "AI workforce for insurance brokerages: AI receptionist, outbound caller, renewals and more, built by Kwoter.",
      email: "u2us@kwoter.co.uk",
      parentOrganization: {
        "@type": "Organization",
        name: "Kwoter",
        legalName: "Kwoter Limited",
        url: "https://www.kwoter.co.uk/",
        description:
          "Kwoter Limited is authorised and regulated by the Financial Conduct Authority. Firm Reference Number 1039951.",
        identifier: {
          "@type": "PropertyValue",
          propertyID: "FCA Firm Reference Number",
          value: "1039951",
        },
      },
    },
    {
      "@type": "WebSite",
      "@id": "https://www.kwoter.ai/#website",
      url: "https://www.kwoter.ai/",
      name: "Kwoter AI",
      publisher: { "@id": "https://www.kwoter.ai/#org" },
      inLanguage: "en-GB",
    },
    {
      "@type": "SoftwareApplication",
      "@id": "https://www.kwoter.ai/#software",
      name: "Kwoter AI",
      url: "https://www.kwoter.ai/",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description:
        "AI operating system for UK insurance brokers. It covers reception, outbound calling, renewals, claims, compliance and finance, and plugs into the systems a brokerage already runs, including Acturis, SSP and Open GI. Pricing is to be announced.",
      provider: { "@id": "https://www.kwoter.ai/#org" },
      areaServed: { "@type": "Country", name: "United Kingdom" },
      featureList: [
        "AI receptionist",
        "Outbound caller",
        "Renewals",
        "Claims",
        "Compliance",
        "Finance",
        "Schemes",
      ],
    },
  ],
};

export const homeJsonLd = JSON.stringify(homeGraph);
