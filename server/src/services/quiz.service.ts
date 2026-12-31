import { Types } from "mongoose";
import { AttemptModel } from "../models/attempt.model.js";
import { QuestionModel } from "../models/question.model.js";
import { QuizQuestionModel } from "../models/quiz-question.model.js";
import { QuizSessionModel } from "../models/quiz-session.model.js";
import { QuizModel } from "../models/quiz.model.js";
import type { QuizSessionProgressInput } from "../validators/quiz.validator.js";

const createQuiz = async (
  title: string,
  description: string | undefined,
  createdBy: Types.ObjectId,
) => {
  const quiz = new QuizModel({
    title,
    description,
    createdBy,
    isPublished: false,
  });
  await quiz.save();
  return quiz;
};

const getPublishedQuizzes = async () => {
  const quizzes = await QuizModel.find({ isPublished: true }).exec();
  return quizzes;
};

const getAllQuizzes = async () => {
  const quizzes = await QuizModel.find({}).sort({ creationDate: -1 }).exec();
  const questionCounts = await QuizQuestionModel.aggregate<{
    _id: Types.ObjectId;
    count: number;
  }>([
    { $match: { quizId: { $in: quizzes.map(({ _id }) => _id) } } },
    { $group: { _id: "$quizId", count: { $sum: 1 } } },
  ]).exec();
  const countsByQuizId = new Map(
    questionCounts.map(({ _id, count }) => [_id.toString(), count]),
  );

  return quizzes.map((quiz) => ({
    ...quiz.toObject(),
    questionCount: countsByQuizId.get(quiz._id.toString()) ?? 0,
  }));
};

const getAttemptsForUser = async (userId: Types.ObjectId) =>
  AttemptModel.find()
    .where("user", userId)
    .sort({ creationDate: -1 })
    .select("quiz correctAnswers totalQuestions percentage creationDate -_id")
    .exec();

const getAttemptById = async (attemptId: string, userId: Types.ObjectId) =>
  AttemptModel.findOne()
    .where("_id", attemptId)
    .where("user", userId)
    .select("quiz correctAnswers totalQuestions percentage creationDate answers")
    .exec();

const getQuizById = async (quizId: string) => {
  const quiz = await QuizModel.findOne({ _id: quizId, isPublished: true }).exec();
  if (!quiz) {
    return null;
  }

  const assignments = await QuizQuestionModel.find({ quizId })
    .sort({ order: 1 })
    .exec();
  const questionIds = assignments.map(({ questionId }) => questionId);
  const questions = questionIds.length > 0
    ? await QuestionModel.find()
        .where("_id")
        .in(questionIds)
        .select("-correctAnswer")
        .exec()
    : [];
  const questionsById = new Map<string, (typeof questions)[number]>();
  for (const question of questions) {
    questionsById.set(question._id.toString(), question);
  }
  const orderedQuestions = assignments.flatMap((assignment) => {
    const question = questionsById.get(assignment.questionId.toString());
    if (!question) {
      return [];
    }

    const { correctAnswer: _correctAnswer, ...questionData } = question.toObject();
    return [{ ...questionData, order: assignment.order }];
  });

  return { quiz, questions: orderedQuestions };
};

const updateQuiz = async (
  quizId: string,
  input: { title: string; description?: string },
) => {
  const quiz = await QuizModel.findById(quizId).exec();
  if (!quiz) {
    return null;
  }

  quiz.title = input.title;
  quiz.description = input.description;
  await quiz.save();

  return quiz;
};

const deleteQuiz = async (quizId: string) => {
  const quiz = await QuizModel.findByIdAndDelete(quizId).exec();
  if (!quiz) {
    return null;
  }

  await QuizQuestionModel.deleteMany({ quizId }).exec();
  return quiz;
};

const setQuizPublished = async (quizId: string, isPublished: boolean) => {
  const quiz = await QuizModel.findById(quizId).exec();
  if (!quiz) {
    return null;
  }

  if (
    isPublished &&
    !(await QuizQuestionModel.exists({ quizId }))
  ) {
    return { status: "no-questions" as const };
  }

  quiz.isPublished = isPublished;
  await quiz.save();

  return { status: "updated" as const, quiz };
};

const assignQuestionToQuiz = async (
  quizId: string,
  questionId: string,
  order: number,
) => {
  if (!(await QuizModel.exists({ _id: quizId }))) {
    return { status: "quiz-not-found" as const };
  }
  if (!(await QuestionModel.exists({ _id: questionId }))) {
    return { status: "question-not-found" as const };
  }
  if (await QuizQuestionModel.findOne({ quizId, questionId }).exec()) {
    return { status: "already-assigned" as const };
  }

  const assignments = await QuizQuestionModel.find({ quizId })
    .sort({ order: -1 })
    .exec();
  if (order > assignments.length) {
    return { status: "invalid-order" as const };
  }

  const assignmentsToShift = assignments.filter(
    (assignment) => assignment.order >= order,
  );
  for (const assignment of assignmentsToShift) {
    assignment.order += 1;
    await assignment.save();
  }

  const quizQuestion = new QuizQuestionModel({ quizId, questionId, order });
  await quizQuestion.save();

  return { status: "assigned" as const, quizQuestion };
};

const getQuizQuestionsForAdmin = async (quizId: string) => {
  if (!(await QuizModel.exists({ _id: quizId }))) {
    return null;
  }

  const assignments = await QuizQuestionModel.find({ quizId })
    .sort({ order: 1 })
    .exec();
  const questions = assignments.length > 0
    ? await QuestionModel.find()
        .where("_id")
        .in(assignments.map(({ questionId }) => questionId))
        .select("-correctAnswer")
        .exec()
    : [];
  const questionsById = new Map(
    questions.map((question) => [question._id.toString(), question]),
  );

  return assignments.flatMap((assignment) => {
    const question = questionsById.get(assignment.questionId.toString());
    if (!question) {
      return [];
    }

    return [{ ...question.toObject(), order: assignment.order }];
  });
};

const assignQuestionsToQuiz = async (
  quizId: string,
  questionIds: string[],
) => {
  if (!(await QuizModel.exists({ _id: quizId }))) {
    return { status: "quiz-not-found" as const };
  }

  const questions = await QuestionModel.find()
    .where("_id")
    .in(questionIds)
    .select("_id")
    .exec();
  if (questions.length !== questionIds.length) {
    return { status: "question-not-found" as const };
  }

  const assignments = await QuizQuestionModel.find({ quizId }).exec();
  const assignedQuestionIds = new Set(
    assignments.map(({ questionId }) => questionId.toString().toLowerCase()),
  );
  if (
    questionIds.some((questionId) =>
      assignedQuestionIds.has(questionId.toLowerCase())
    )
  ) {
    return { status: "already-assigned" as const };
  }

  const quizQuestions = await QuizQuestionModel.insertMany(
    questionIds.map((questionId, index) => ({
      quizId,
      questionId,
      order: assignments.length + index,
    })),
  );

  return { status: "assigned" as const, quizQuestions };
};

const removeQuestionFromQuiz = async (quizId: string, questionId: string) => {
  if (!(await QuizModel.exists({ _id: quizId }))) {
    return { status: "quiz-not-found" as const };
  }

  const quizQuestion = await QuizQuestionModel.findOneAndDelete({
    quizId,
    questionId,
  }).exec();

  if (!quizQuestion) {
    return { status: "assignment-not-found" as const };
  }

  const assignmentsToShift = await QuizQuestionModel.find({
    quizId,
    order: { $gt: quizQuestion.order },
  })
    .sort({ order: 1 })
    .exec();

  for (const assignment of assignmentsToShift) {
    assignment.order -= 1;
    await assignment.save();
  }

  return { status: "removed" as const };
};

const updateQuestionOrder = async (
  quizId: string,
  questionId: string,
  newOrder: number,
) => {
  if (!(await QuizModel.exists({ _id: quizId }))) {
    return { status: "quiz-not-found" as const };
  }

  const assignment = await QuizQuestionModel.findOne({
    quizId,
    questionId,
  }).exec();
  if (!assignment) {
    return { status: "assignment-not-found" as const };
  }

  const assignments = await QuizQuestionModel.find({ quizId })
    .sort({ order: 1 })
    .exec();
  if (newOrder >= assignments.length) {
    return { status: "invalid-order" as const };
  }

  if (assignment.order === newOrder) {
    return { status: "updated" as const, quizQuestion: assignment };
  }

  const previousOrder = assignment.order;
  const temporaryOrder = Math.max(...assignments.map(({ order }) => order)) + 1;

  assignment.order = temporaryOrder;
  await assignment.save();

  const assignmentsToShift = assignments
    .filter((item) => !item._id.equals(assignment._id) && (
      newOrder < previousOrder
        ? item.order >= newOrder && item.order < previousOrder
        : item.order > previousOrder && item.order <= newOrder
    ))
    .sort((left, right) =>
      newOrder < previousOrder
        ? right.order - left.order
        : left.order - right.order
    );

  for (const item of assignmentsToShift) {
    item.order += newOrder < previousOrder ? 1 : -1;
    await item.save();
  }

  assignment.order = newOrder;
  await assignment.save();

  return { status: "updated" as const, quizQuestion: assignment };
};

const beginQuiz = async (quizId: string, userId?: Types.ObjectId) => {
  const quiz = await QuizModel.findOne({ _id: quizId, isPublished: true }).exec();
  if (!quiz) {
    return null;
  }

  if (userId) {
    const existingSession = await QuizSessionModel.findOne({
      quiz: quiz._id,
      user: userId,
      status: "in_progress",
    })
      .sort({ startedAt: -1 })
      .exec();
    if (existingSession) {
      return serializeQuizSession(quiz, existingSession);
    }
  }

  const assignments = await QuizQuestionModel.find({ quizId })
    .sort({ order: 1 })
    .exec();
  const questionIds = assignments.map(({ questionId }) => questionId);
  const questions = questionIds.length > 0
    ? await QuestionModel.find()
        .where("_id")
        .in(questionIds)
        .exec()
    : [];
  const questionsById = new Map<string, (typeof questions)[number]>();
  for (const question of questions) {
    questionsById.set(question._id.toString(), question);
  }
  const orderedQuestions = assignments.flatMap((assignment) => {
    const question = questionsById.get(assignment.questionId.toString());
    if (!question) {
      throw new Error("Assigned question not found.");
    }

    return [{
      questionId: question._id,
      order: assignment.order,
      text: question.text,
      options: question.options.map((option) => ({
        optionId: option._id,
        text: option.text,
      })),
      correctAnswer: question.correctAnswer,
    }];
  });

  const startedAt = new Date();
  const session = new QuizSessionModel({
    quiz: quiz._id,
    ...(userId && { user: userId }),
    questions: orderedQuestions,
    startedAt,
    status: orderedQuestions.length === 0 ? "completed" : "in_progress",
    completedAt: orderedQuestions.length === 0 ? startedAt : null,
  });
  await session.save();

  return serializeQuizSession(quiz, session);
};

const serializeQuizSession = (
  quiz: InstanceType<typeof QuizModel>,
  session: InstanceType<typeof QuizSessionModel>,
) => ({
  quiz,
  sessionId: session._id.toString(),
  currentQuestionIndex: session.currentQuestionIndex,
  selectedOptions: session.selectedOptions.map(({ questionId, selectedOption }) => ({
    questionId: questionId.toString(),
    selectedOption: selectedOption.toString(),
  })),
  answers: session.answers.map((answer) => {
    const question = session.questions.find((item) =>
      item.questionId.equals(answer.questionId)
    );
    if (!question) {
      throw new Error("Quiz session contains an answer for an unknown question.");
    }

    return {
      questionId: answer.questionId.toString(),
      selectedOption: answer.selectedOption.toString(),
      isCorrect: answer.isCorrect,
      correctAnswer: question.correctAnswer.toString(),
    };
  }),
  questions: session.questions.map(({ questionId, order, text, options }) => ({
    _id: questionId,
    order,
    text,
    options: options.map(({ optionId, text: optionText }) => ({
      _id: optionId,
      text: optionText,
    })),
  })),
});

const getQuizSessionById = async (
  sessionId: string,
  userId: Types.ObjectId,
) => {
  const session = await QuizSessionModel.findOne({
    _id: sessionId,
    user: userId,
  }).exec();
  if (!session) {
    return null;
  }

  const quiz = await QuizModel.findById(session.quiz).exec();
  if (!quiz) {
    return null;
  }

  return serializeQuizSession(quiz, session);
};

const saveQuizSessionProgress = async (
  sessionId: string,
  userId: Types.ObjectId,
  input: QuizSessionProgressInput,
) => {
  const session = await QuizSessionModel.findOne({
    _id: sessionId,
    user: userId,
  }).exec();
  if (!session) {
    return { status: "session-not-found" as const };
  }
  if (session.status !== "in_progress") {
    return { status: "session-completed" as const };
  }
  if (input.currentQuestionIndex >= session.questions.length) {
    return { status: "invalid-progress" as const };
  }

  const selectedQuestionIds = new Set<string>();
  const selections = [];
  for (const selection of input.selectedOptions) {
    if (selectedQuestionIds.has(selection.questionId)) {
      return { status: "invalid-progress" as const };
    }
    selectedQuestionIds.add(selection.questionId);

    const question = session.questions.find(
      (item) => item.questionId.toString() === selection.questionId,
    );
    const optionIsValid = question?.options.some(
      (option) => option.optionId.toString() === selection.selectedOption,
    );
    const existingAnswer = session.answers.find(
      (answer) => answer.questionId.toString() === selection.questionId,
    );
    if (
      !question ||
      !optionIsValid ||
      (existingAnswer && !existingAnswer.selectedOption.equals(selection.selectedOption))
    ) {
      return { status: "invalid-progress" as const };
    }

    selections.push({
      questionId: new Types.ObjectId(selection.questionId),
      selectedOption: new Types.ObjectId(selection.selectedOption),
    });
  }

  session.currentQuestionIndex = input.currentQuestionIndex;
  session.set("selectedOptions", selections);
  await session.save();
  return { status: "updated" as const };
};

const submitQuizAnswer = async (
  quizId: string,
  sessionId: string,
  questionId: string,
  selectedOption: string,
) => {
  for (;;) {
    const session = await QuizSessionModel.findOne({
      _id: sessionId,
      quiz: quizId,
    }).exec();
    if (!session) {
      return { status: "session-not-found" as const };
    }
    if (session.status !== "in_progress") {
      return { status: "session-completed" as const };
    }

    const question = session.questions.find(
      (item) => item.questionId.toString() === questionId,
    );
    if (!question) {
      return { status: "question-not-in-session" as const };
    }
    if (session.answers.some((answer) => answer.questionId.toString() === questionId)) {
      return { status: "already-answered" as const };
    }
    if (!question.options.some((option) => option.optionId.toString() === selectedOption)) {
      return { status: "invalid-option" as const };
    }

    const isCorrect = question.correctAnswer.toString() === selectedOption;
    const now = new Date();
    const updatedSession = await QuizSessionModel.findOneAndUpdate(
      {
        _id: sessionId,
        quiz: quizId,
        status: "in_progress",
        __v: session.__v,
        "answers.questionId": { $ne: questionId },
      },
      {
        $push: {
          answers: {
            questionId,
            selectedOption,
            isCorrect,
            answeredAt: now,
          },
        },
        $inc: { __v: 1 },
      },
      { new: true },
    ).exec();

    if (!updatedSession) {
      continue;
    }

    return {
      status: "answered" as const,
      isCorrect,
      correctAnswer: question.correctAnswer,
    };
  }
};

function getSessionResult(session: InstanceType<typeof QuizSessionModel>) {
  const answers = session.answers.map((answer) => {
    const question = session.questions.find((item) =>
      item.questionId.equals(answer.questionId)
    );
    if (!question) {
      throw new Error("Completed session contains an unknown answer.");
    }

    return {
      questionId: answer.questionId,
      selectedOption: answer.selectedOption,
      isCorrect: question.correctAnswer.equals(answer.selectedOption),
    };
  });
  const score = answers.reduce((total, answer) => total + Number(answer.isCorrect), 0);
  const totalQuestions = session.questions.length;

  return {
    score,
    totalQuestions,
    percentage: totalQuestions === 0 ? 0 : (score / totalQuestions) * 100,
    answers,
  };
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

async function upsertAttemptIfMissing(
  session: InstanceType<typeof QuizSessionModel>,
  result: ReturnType<typeof getSessionResult>,
): Promise<boolean> {
  if (!session.user) {
    return false;
  }

  const filter = { session: session._id.toString() };
  const attemptAlreadyExists = Boolean(await AttemptModel.exists(filter));
  const attemptData = {
    session: session._id,
    user: session.user,
    quiz: session.quiz,
    answers: session.questions.map((question) => {
      const answer = session.answers.find((item) =>
        item.questionId.equals(question.questionId)
      );
      if (!answer) {
        throw new Error("Completed session is missing an answer.");
      }

      return {
        question: question.questionId,
        questionSnapshot: {
          text: question.text,
          options: question.options.map((option) => ({
            optionId: option.optionId,
            text: option.text,
          })),
          correctAnswer: question.correctAnswer,
        },
        selectedOption: answer.selectedOption,
        isCorrect: answer.selectedOption.equals(question.correctAnswer),
      };
    }),
    correctAnswers: result.score,
    totalQuestions: result.totalQuestions,
    percentage: result.percentage,
  };

  const upsert = () =>
    AttemptModel.findOneAndUpdate(
      filter,
      { $setOnInsert: attemptData },
      {
        upsert: true,
        new: true,
        runValidators: true,
      },
    ).exec();

  let upsertedAttempt;
  try {
    upsertedAttempt = await upsert();
  } catch (error) {
    if (!isDuplicateKeyError(error)) {
      throw error;
    }

    upsertedAttempt = await upsert();
  }

  if (!upsertedAttempt) {
    throw new Error("Attempt upsert did not return a document.");
  }

  return !attemptAlreadyExists;
}

const completeQuizSession = async (sessionId: string) => {
  for (;;) {
    const session = await QuizSessionModel.findById(sessionId).exec();
    if (!session) {
      return { status: "session-not-found" as const };
    }
    if (session.status !== "in_progress") {
      const result = getSessionResult(session);
      if (await upsertAttemptIfMissing(session, result)) {
        return { status: "completed" as const, ...result };
      }

      return { status: "session-completed" as const };
    }
    if (
      session.answers.length !== session.questions.length
      || session.questions.some((question) =>
        !session.answers.some((answer) =>
          answer.questionId.equals(question.questionId)
        )
      )
    ) {
      return { status: "incomplete" as const };
    }

    const result = getSessionResult(session);
    const completedAt = new Date();
    const completedSession = await QuizSessionModel.findOneAndUpdate(
      {
        _id: session._id,
        status: "in_progress",
        __v: session.__v,
      },
      {
        $set: { status: "completed", completedAt },
        $inc: { __v: 1 },
      },
      { new: true },
    ).exec();
    if (!completedSession) {
      continue;
    }

    const attemptCreated = await upsertAttemptIfMissing(completedSession, result);
    if (completedSession.user && !attemptCreated) {
      return { status: "session-completed" as const };
    }

    return {
      status: "completed" as const,
      ...result,
    };
  }
};

export {
  createQuiz,
  getPublishedQuizzes,
  getAllQuizzes,
  getAttemptsForUser,
  getAttemptById,
  getQuizById,
  updateQuiz,
  deleteQuiz,
  setQuizPublished,
  assignQuestionToQuiz,
  getQuizQuestionsForAdmin,
  assignQuestionsToQuiz,
  removeQuestionFromQuiz,
  updateQuestionOrder,
  beginQuiz,
  getQuizSessionById,
  saveQuizSessionProgress,
  submitQuizAnswer,
  completeQuizSession,
};