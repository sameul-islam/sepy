import { verifyProductImageAssets } from "../services/cloudinary.service.js";

const validImage = {
  url: "https://res.cloudinary.com/d6xbcdkz/image/upload/v1796455072/sepy/products/8029c8d3-7be9-43eb-bf3a-44c1804a67e3.webp",
  publicId: "sepy/products/8029c8d3-7be9-43eb-bf3a-44c1804a67e3",
  width: 1600,
  height: 1920,
};

const tests = [
  {
    name: "Mismatched URL and Public ID",
    image: {
      ...validImage,
      // শুধু URL-এর version পরিবর্তন করা হয়েছে।
      url: validImage.url.replace("/v1796455072/", "/v1796455073/"),
    },
    expected: "Product image verification failed.",
  },
  {
    name: "Invalid image hostname",
    image: {
      ...validImage,
      url: "https://example.com/image.webp",
    },
    expected: "Invalid product image asset reference.",
  },
  {
    name: "Cloudinary image without Public ID",
    image: {
      url: validImage.url,
      width: 1600,
      height: 1920,
    },
    expected: "Cloudinary images must include their public ID.",
  },
  {
    name: "Malformed Public ID",
    image: {
      ...validImage,
      publicId: "sepy/products/not-a-valid-uuid",
    },
    expected: "Invalid product image asset reference.",
  },
];

let failed = 0;

for (const test of tests) {
  try {
    await verifyProductImageAssets([test.image]);

    console.error(`FAIL: ${test.name} was accepted.`);
    failed++;
  } catch (error) {
    if (error instanceof Error && error.message === test.expected) {
      console.log(`PASS: ${test.name}`);
    } else {
      console.error(`FAIL: ${test.name}`);
      console.error(error instanceof Error ? error.message : "Unknown error");
      failed++;
    }
  }
}

if (failed > 0) {
  console.error(`\n${failed} test(s) failed.`);
  process.exitCode = 1;
} else {
  console.log("\nAll remaining Cloudinary tests passed.");
}
