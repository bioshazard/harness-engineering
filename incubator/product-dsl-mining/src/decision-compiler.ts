export type RelationSpec = {
  kind: string;
  subject: string;
  scope: string;
  observations: string[];
};

export type QuestionOption = {
  id: string;
  claim: string;
  capsule: {
    id: string;
    kind: "product" | "capability" | "leaf" | "overlay";
  };
  relation: RelationSpec;
  adapterAssertion: string | null;
};

export type QuestionCatalog = {
  schemaVersion: 1;
  id: string;
  intent: string;
  source: Record<string, unknown>;
  questions: Array<{
    id: string;
    question: string;
    options: QuestionOption[];
  }>;
};

export type AnswerSet = {
  schemaVersion: 1;
  answers: Array<{
    questionId: string;
    choiceId: string;
    answer: string;
  }>;
};

export type CompiledDecisions = {
  contract: {
    schemaVersion: 1;
    id: string;
    intent: string;
    source: Record<string, unknown>;
    capsules: Array<{
      id: string;
      kind: QuestionOption["capsule"]["kind"];
      claim: string;
      derivedFrom: string;
      relation: RelationSpec;
    }>;
  };
  validatorPlan: {
    schemaVersion: 1;
    checks: Array<{
      questionId: string;
      capsuleId: string;
      relation: RelationSpec;
      adapterAssertion: string;
    }>;
  };
  trace: Array<{
    questionId: string;
    question: string;
    answer: string;
    capsuleId: string;
    claim: string;
  }>;
};

function unique<T>(values: T[]): boolean {
  return new Set(values).size === values.length;
}

export function compileDecisions(
  catalog: QuestionCatalog,
  answerSet: AnswerSet,
): CompiledDecisions {
  if (catalog.schemaVersion !== 1 || answerSet.schemaVersion !== 1) {
    throw new Error("Unsupported decision schema version");
  }
  if (
    catalog.intent.trim() === "" ||
    !unique(catalog.questions.map((question) => question.id)) ||
    !unique(answerSet.answers.map((answer) => answer.questionId))
  ) {
    throw new Error("Invalid or duplicate decision input");
  }

  const answers = new Map(
    answerSet.answers.map((answer) => [answer.questionId, answer]),
  );
  const selections = catalog.questions.map((question) => {
    const answer = answers.get(question.id);
    if (!answer || answer.answer.trim() === "") {
      throw new Error(`Missing answer for ${question.id}`);
    }
    const option = question.options.find(
      (candidate) => candidate.id === answer.choiceId,
    );
    if (!option) {
      throw new Error(
        `Unknown choice ${answer.choiceId} for ${question.id}`,
      );
    }
    return { question, answer, option };
  });

  if (answers.size !== selections.length) {
    throw new Error("Answers contain an unknown question");
  }

  return {
    contract: {
      schemaVersion: 1,
      id: catalog.id.replace(/-discovered-questions$/, "-contract"),
      intent: catalog.intent,
      source: catalog.source,
      capsules: selections.map(({ question, option }) => ({
        id: option.capsule.id,
        kind: option.capsule.kind,
        claim: option.claim,
        derivedFrom: question.id,
        relation: option.relation,
      })),
    },
    validatorPlan: {
      schemaVersion: 1,
      checks: selections.flatMap(({ question, option }) =>
        option.adapterAssertion === null
          ? []
          : [{
              questionId: question.id,
              capsuleId: option.capsule.id,
              relation: option.relation,
              adapterAssertion: option.adapterAssertion,
            }],
      ),
    },
    trace: selections.map(({ question, answer, option }) => ({
      questionId: question.id,
      question: question.question,
      answer: answer.answer,
      capsuleId: option.capsule.id,
      claim: option.claim,
    })),
  };
}

export function serializeDecisions(
  compiled: CompiledDecisions,
): Record<string, string> {
  const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
  return {
    "contract.json": json(compiled.contract),
    "validator-plan.json": json(compiled.validatorPlan),
    "decision-trace.json": json(compiled.trace),
  };
}
