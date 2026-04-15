import TopNav from "./components/TopNav";
import HeroSection from "./components/HeroSection";
import OverviewSection from "./components/OverviewSection";
import ArchitectureSection from "./components/ArchitectureSection";
import TechSection from "./components/TechSection";
import DashboardSection from "./components/DashboardSection";
import ProofSection from "./components/ProofSection";

export default function Page() {
  return (
    <>
      <TopNav />
      <HeroSection />
      <OverviewSection />
      <ArchitectureSection />
      <TechSection />
      <DashboardSection />
      <ProofSection />
    </>
  );
}
