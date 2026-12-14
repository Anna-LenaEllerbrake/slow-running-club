import type { AttributeValue } from "@aws-sdk/client-dynamodb";
import { unmarshall } from "@aws-sdk/util-dynamodb";
import type { DynamoDBStreamHandler } from "aws-lambda";
import { cancellationMail, reinstatedMail, type Mail } from "../../shared/notification-emails";
import {
  berlinDate,
  findRun,
  getPerson,
  groupByOwner,
  itemsOnDates,
  requireEnv,
  runInfo,
  sendAll,
  type Cancellation,
  type Shift,
} from "../../shared/notifications";

export const handler: DynamoDBStreamHandler = async (event) => {
  const userPoolId = requireEnv("USER_POOL_ID");
  const today = berlinDate(0);

  for (const record of event.Records) {
    // INSERT = Lauf abgesagt, REMOVE = Absage zurückgenommen
    const cancelled = record.eventName === "INSERT";
    if (!cancelled && record.eventName !== "REMOVE") continue;
    const image = cancelled ? record.dynamodb?.NewImage : record.dynamodb?.OldImage;
    if (!image) continue;

    const cancellation = unmarshall(image as Record<string, AttributeValue>) as Cancellation;
    const run = findRun(cancellation.runId);
    if (!run || cancellation.date < today) continue;

    const shifts = (
      await itemsOnDates<Shift>(requireEnv("PACER_SHIFT_TABLE"), [cancellation.date])
    ).filter((s) => s.runId === cancellation.runId);

    const jobs: { to: string; mail: Mail }[] = [];
    for (const own of groupByOwner(shifts).values()) {
      const person = await getPerson(userPoolId, own[0].owner!);
      if (!person) continue;
      const details = {
        name: person.name,
        run: runInfo(run, cancellation.date),
        groups: own.map((s) => s.group),
      };
      jobs.push({
        to: person.email,
        mail: cancelled
          ? cancellationMail({ ...details, reason: cancellation.reason })
          : reinstatedMail(details),
      });
    }

    const result = await sendAll(jobs);
    console.log(cancelled ? "Absage verschickt" : "Zurücknahme verschickt", {
      date: cancellation.date,
      runId: cancellation.runId,
      ...result,
    });
  }
};
