import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.attempt.deleteMany();
  await prisma.vocabItem.deleteMany();
  await prisma.folder.deleteMany();

  const essentials = await prisma.folder.create({
    data: {
      name: "Unit 1 - Essentials",
      description: "Starter vocabulary for daily conversation.",
      vocabItems: {
        create: [
          {
            word: "schedule",
            ipa: "/ˈʃedjuːl/",
            meaning: "a plan of activities",
            exampleSentence: "My schedule is full on Monday.",
            locale: "en-GB"
          },
          {
            word: "comfortable",
            ipa: "/ˈkʌmftəbl/",
            meaning: "feeling physically relaxed",
            exampleSentence: "These shoes are comfortable.",
            locale: "en-GB"
          },
          {
            word: "through",
            ipa: "/θruː/",
            meaning: "from one side to the other",
            exampleSentence: "We walked through the tunnel.",
            locale: "en-GB"
          }
        ]
      }
    }
  });

  await prisma.folder.create({
    data: {
      name: "Unit 2 - Workplace",
      description: "Useful words for office conversations.",
      vocabItems: {
        create: [
          {
            word: "colleague",
            ipa: "/ˈkɒliːɡ/",
            meaning: "someone you work with",
            exampleSentence: "My colleague joined the meeting early.",
            locale: "en-GB"
          },
          {
            word: "analysis",
            ipa: "/əˈnæləsɪs/",
            meaning: "detailed examination of something",
            exampleSentence: "The analysis is ready for review.",
            locale: "en-GB"
          }
        ]
      }
    }
  });

  const firstWord = await prisma.vocabItem.findFirstOrThrow({
    where: { folderId: essentials.id },
    orderBy: { createdAt: "asc" }
  });

  await prisma.attempt.create({
    data: {
      vocabItemId: firstWord.id,
      recognizedText: "schedule",
      score: 87,
      accuracy: 84,
      fluency: 90,
      completeness: 100,
      prosody: 74,
      errorSummary: "Good attempt. Keep the opening /ʃ/ crisp and the stress on the first syllable.",
      rawResponseJson: JSON.stringify({ seeded: true })
    }
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
