import "dotenv/config";
import { testEmail } from "./utils/email";

testEmail()
  .then(() => {
    console.log("Email sent successfully");
  })
  .catch((error) => {
    console.error("Email sending fail:", error.message);
  });
