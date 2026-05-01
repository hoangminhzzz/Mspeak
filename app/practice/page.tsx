import { auth } from "@/auth";
import { PracticeStudio } from "@/components/PracticeStudio";

export default async function PracticePage() {
  const session = await auth();

  if (!session?.user) {
    return null;
  }

  return <PracticeStudio />;
}
