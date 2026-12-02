import AdmZip from 'adm-zip';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

try {
  console.log('📦 Starting Netlify-ready production build...');
  
  // 1. Run the build command
  console.log('🚀 Running Vite production build...');
  execSync('npm run build', { stdio: 'inherit' });
  
  console.log('✅ Build completed successfully! Zipping "dist" directory...');

  // 2. Zip the dist folder
  const zip = new AdmZip();
  const distPath = path.resolve('dist');

  if (!fs.existsSync(distPath)) {
    throw new Error('Build output directory "dist" does not exist!');
  }

  // Add the entire dist folder to the root of the zip file
  zip.addLocalFolder(distPath);

  // 3. Save the zip file
  const zipName = 'netlify-deploy.zip';
  zip.writeZip(zipName);
  
  console.log(`\n🎉 Success! Created deployable archive: ${zipName}`);
  console.log('--------------------------------------------------');
  console.log(`You can now download "${zipName}" from the file explorer`);
  console.log('and drag-and-drop it directly onto Netlify at:');
  console.log('👉 https://app.netlify.com/drop');
  console.log('--------------------------------------------------\n');

} catch (error) {
  console.error('❌ Error during packaging:', error.message);
  process.exit(1);
}
