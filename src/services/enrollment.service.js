const Enrollment = require("../models/Enrollment");
const Course = require("../models/Course");

const enrollCourse = async (studentId, courseId, batchId = null) => {
  const course = await Course.findById(courseId);
  if (!course) throw new Error("Course not found");

  // Check if already enrolled
  let enrollment = await Enrollment.findOne({
    student: studentId,
    course: courseId,
  });

  if (enrollment) {
    throw new Error("Already enrolled in this course");
  }

  // Create new enrollment
  enrollment = await Enrollment.create({
    student: studentId,
    course: courseId,
    batchId,
    progress: { completedLessons: [], percent: 0 },
  });

  return enrollment;
};

const getMyEnrollments = async (studentId) => {
  return Enrollment.find({ student: studentId })
    .populate("course", "title instructorName price category tags")
    .sort({ createdAt: -1 });
};

const completeLesson = async (enrollId, lessonId, studentId) => {
  if (!lessonId) throw new Error("Lesson ID is required");

  const enrollment = await Enrollment.findById(enrollId);
  if (!enrollment) throw new Error("Enrollment not found");

  if (studentId && String(enrollment.student) !== String(studentId)) {
    throw new Error("Not authorized to update this enrollment");
  }

  const course = await Course.findById(enrollment.course);
  if (!course) throw new Error("Course not found");

  const validLessonIds = new Set();
  (course.syllabus || []).forEach((mod) => {
    (mod.lessons || []).forEach((les) => {
      validLessonIds.add(String(les._id));
    });
  });

  if (!validLessonIds.has(String(lessonId))) {
    throw new Error("Lesson not found in this course");
  }

  // avoid duplicates
  const alreadyDone = enrollment.progress.completedLessons
    .map(String)
    .includes(String(lessonId));

  if (!alreadyDone) {
    enrollment.progress.completedLessons.push(lessonId);
  }

  // calculate percent
  const totalLessons = validLessonIds.size;
  const completed = enrollment.progress.completedLessons.filter((id) =>
    validLessonIds.has(String(id))
  ).length;
  enrollment.progress.percent =
    totalLessons === 0 ? 0 : Math.min(100, Math.round((completed / totalLessons) * 100));

  await enrollment.save();
  return enrollment;
};

module.exports = { enrollCourse, getMyEnrollments, completeLesson };
