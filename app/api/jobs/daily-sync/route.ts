import { prisma } from "@/lib/prisma";
import { isAuthorizedCronRequest } from "@/lib/auth/permissions";



export async function GET(request: Request) {
  try {
    // Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` automatically.
    if (!isAuthorizedCronRequest(request)) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    const configuredSecret = process.env.CRON_SECRET!.trim();
    const activeClients = await prisma.client.findMany({
      where: {
        status: "active",
      },
      include: {
        assets: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const jobs: Array<{
      clientId: string;
      clientName: string;
      platform: string;
      assetId: string;
      success: boolean;
      message: string;
    }> = [];

    for (const client of activeClients) {
      for (const asset of client.assets.filter((item) =>
        ["facebook", "instagram", "ads"].includes(item.platform),
      )) {
        try {
          const syncResponse = await fetch(
            `${process.env.NEXTAUTH_URL}/api/meta/sync`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-cron-secret": configuredSecret,
              },
              body: JSON.stringify({
                clientId: client.id,
                platform: asset.platform,
              }),
            }
          );

          const syncJson = await syncResponse.json();

          jobs.push({
            clientId: client.id,
            clientName: client.name,
            platform: asset.platform,
            assetId: asset.assetId,
            success: syncResponse.ok,
            message: syncJson?.message || syncJson?.error || "Completed",
          });
        } catch (error) {
          jobs.push({
            clientId: client.id,
            clientName: client.name,
            platform: asset.platform,
            assetId: asset.assetId,
            success: false,
            message:
              error instanceof Error ? error.message : "Daily sync job failed",
          });
        }
      }
    }

    const successCount = jobs.filter((job) => job.success).length;
    const failedCount = jobs.filter((job) => !job.success).length;

    return Response.json({
      success: true,
      totalJobs: jobs.length,
      successCount,
      failedCount,
      jobs,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Daily sync job failed",
      },
      { status: 500 }
    );
  }
}
