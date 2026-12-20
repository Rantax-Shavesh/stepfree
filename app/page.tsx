import { StepFreeApp } from "@/components/StepFreeApp";
import { cedarGrove } from "@/seed/school";

export default function Home() {
  return <StepFreeApp school={cedarGrove} />;
}
