fetch("http://localhost:4000/api/onboarding/request", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    applicantType: "starter",
    applicantName: "Test",
    applicantEmail: "test@test.com",
    password: "Password123!",
    applicantPhone: "1234567",
    companyName: "Test Co",
    domain: "agriculture",
    country: "",
    state: "",
    city: "",
    addressLine1: "",
    postalCode: "",
    website: "",
    businessSummary: ""
  })
}).then(res => res.json()).then(console.log).catch(console.error);
