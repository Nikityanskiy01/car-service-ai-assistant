-- Итог ремонта можно сохранить без оценки ИИ.
ALTER TABLE "consultation_feedback" ALTER COLUMN "verdict" DROP NOT NULL;
