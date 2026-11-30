import "dotenv/config"
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

export const sendEmail = async (to: string, subject: string, text: string) => {
  const { data, error } = await resend.emails.send({
    from: "Gaming Library <onboarding@resend.dev>",
    to,
    subject,
    text,
  });

  if (error) {
    throw new Error(error.message);
  }
  return data;
};

export const testEmail = async () => {
  return await sendEmail(
    "data212entry@gmail.com",
    "Gaming Library test",
    "Resend email service is working!",
  );
};
