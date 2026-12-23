import { bootstrapApplication } from '@angular/platform-browser';
import { registerLicense } from '@syncfusion/ej2-base';
import { AppComponent } from './app/app.component';

// Register your Syncfusion license key to remove the trial banner.
// Get a key from https://www.syncfusion.com/account/downloads
registerLicense('YOUR_LICENSE_KEY');

bootstrapApplication(AppComponent).catch((error: unknown) => console.error(error));
