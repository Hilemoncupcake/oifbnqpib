// Mastery staging (Phase 1). Each word climbs three productive stages:
//   1 = recognise, 2 = retrieve, 3 = use.
// The exercise type is chosen by the current stage (see quiz.js), so promotion
// here gradually forces more productive retrieval.
const Stages = {
  THRESHOLD: 2, // consecutive correct answers needed to advance a stage

  // Mutates and returns the given progress-like object ({ stage, stageStreak,
  // isNew }). `questionStage` is the stage of the question that was answered.
  update(progress, correct, questionStage) {
    // A word that has never been seen always begins at stage 1.
    if (progress.isNew) {
      progress.stage = 1;
      progress.stageStreak = 0;
    }

    let stage = progress.stage || 1;
    let streak = progress.stageStreak || 0;

    // Recognition-only drills cannot promote a word from retrieval to active use.
    if (correct && questionStage < stage) return progress;
    if (correct) {
      streak++;
      if (streak >= this.THRESHOLD && stage < 3) {
        stage++;
        streak = 0;
      }
    } else {
      streak = 0;
      // A miss on a productive (stage 2/3) question drops the word back a stage.
      if (questionStage >= 2) {
        stage = Math.max(1, stage - 1);
      }
    }

    progress.stage = stage;
    progress.stageStreak = streak;
    return progress;
  }
};
