import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Seva Bot by GreenTech Innovations",
    short_name: "Seva Bot",
    description:
      "Mobile-first agri-tech platform connecting Farmers, Government, Transporters, Marketers, and Admin in Tamil, English, and Hindi.",
    start_url: "/",
    display: "standalone",
    background_color: "#F4EFE4",
    theme_color: "#1B4332",
  };
}
