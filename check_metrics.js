const { PrismaClient } = require('@prisma/client');

async function checkMetrics() {
  const prisma = new PrismaClient();

  try {
    const data = await prisma.dailyMetric.findMany({
      where: {
        assetId: '384749345696454'
      },
      orderBy: { date: 'desc' },
      take: 30
    });

    console.log('All recent metrics data:');
    console.log(JSON.stringify(data, null, 2));
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkMetrics();