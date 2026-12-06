// js/epiPdfGeneral.js
// Generación local del PDF del formato epidemiológico general (Anverso, Reverso, EPI-1 Individual)

import {
  PDFDocument, StandardFonts
} from 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm';
import {
  obtenerBytesPlantilla,
  prepararContextoEpiGeneral
} from './epiUtils.js';

const BOXES = {"p0":{"V4":[306.42,782.05,244,9.13],"AC6":[388.95,761.96,23.4,10.96],"AF6":[431.14,761.96,38.52,10.96],"AJ6":[498.69,761.96,51.73,10.96],"L8":[178.69,743.7,66.62,9.13],"Q8":[245.31,743.7,109.11,9.13],"Z8":[354.43,743.7,184.48,9.13],"E11":[96.59,716.32,106.69,9.13],"N11":[203.28,716.32,80.12,9.13],"T11":[283.4,716.32,71.03,9.13],"Z11":[354.43,716.32,57.93,9.13],"AL11":[527.4,716.32,11.51,9.13],"AM11":[538.9,716.32,11.51,9.13],"D14":[85.08,688.93,21.82,9.13],"G14":[117.62,688.93,27.36,9.13],"J14":[153.71,688.93,24.98,9.13],"Q14":[245.31,688.93,49.59,9.13],"X14":[331.41,688.93,34.52,9.13],"AF14":[431.14,688.93,119.27,9.13],"F16":[106.9,670.67,224.51,9.13],"AD16":[400.46,670.67,149.95,9.13],"I18":[144.98,652.41,126.91,9.13],"S18":[271.89,652.41,117.06,9.13],"AC18":[388.95,652.41,161.46,9.13],"I20":[144.98,634.61,405.43,9.13],"M22":[190.59,616.36,359.82,9.13],"S24":[271.89,598.1,23.02,9.13],"V24":[306.42,598.1,25,9.13],"Y24":[342.92,598.1,23.02,9.13],"AB24":[377.44,598.1,23.02,9.13],"S26":[271.89,579.84,23.02,9.13],"V26":[306.42,579.84,25,9.13],"Y26":[342.92,579.84,23.02,9.13],"AB26":[377.44,579.84,23.02,9.13],"AG26":[455.78,579.84,23.32,9.13],"L27":[178.69,570.71,52.35,9.13],"M29":[190.59,552.45,12.69,9.13],"M30":[190.59,543.32,12.69,9.13],"M31":[190.59,534.2,12.69,9.13],"M32":[190.59,525.07,12.69,9.13],"M33":[190.59,515.94,12.69,9.13],"M34":[190.59,506.81,12.69,9.13],"M35":[190.59,497.68,12.69,9.13],"M36":[190.59,488.55,12.69,9.13],"V29":[306.42,552.45,13.49,9.13],"V30":[306.42,543.32,13.49,9.13],"V31":[306.42,534.2,13.49,9.13],"V32":[306.42,525.07,13.49,9.13],"V33":[306.42,515.94,13.49,9.13],"V34":[306.42,506.81,13.49,9.13],"V35":[306.42,497.68,13.49,9.13],"V36":[306.42,488.55,13.49,9.13],"AE29":[412.35,552.45,18.79,9.13],"AE30":[412.35,543.32,18.79,9.13],"AE31":[412.35,534.2,18.79,9.13],"AE32":[412.35,525.07,18.79,9.13],"AE33":[412.35,515.94,18.79,9.13],"AE34":[412.35,506.81,18.79,9.13],"AE35":[412.35,497.68,18.79,9.13],"AE36":[412.35,488.55,18.79,9.13],"AM29":[538.9,552.45,11.51,9.13],"AM30":[538.9,543.32,11.51,9.13],"AM31":[538.9,534.2,11.51,9.13],"AM32":[538.9,525.07,11.51,9.13],"AM33":[538.9,515.94,11.51,9.13],"AM34":[538.9,506.81,11.51,9.13],"AM35":[538.9,497.68,11.51,9.13],"AM36":[538.9,488.55,11.51,9.13],"H37":[135.45,479.42,253.5,9.13],"C40":[67.25,452.04,483.16,9.13],"C41":[67.25,445.65,483.16,6.39],"C42":[67.25,439.26,483.16,6.39],"C43":[67.25,432.87,483.16,6.39],"C44":[67.25,426.49,483.16,6.39],"C45":[67.25,420.1,483.16,6.39],"C46":[67.25,413.71,483.16,6.39],"C47":[67.25,407.33,483.16,6.39],"C48":[67.25,400.94,483.16,6.39],"C49":[67.25,394.55,483.16,6.39],"I51":[144.98,376.3,8.73,9.13],"K51":[166.8,376.3,11.89,9.13],"P51":[231.04,376.3,200.1,9.13],"AJ51":[498.69,376.3,51.73,9.13],"L53":[178.69,358.04,11.89,9.13],"L54":[178.69,348.91,11.89,9.13],"L55":[178.69,339.78,11.89,9.13],"Y53":[342.92,358.04,11.51,9.13],"AH53":[469.66,358.04,9.45,9.13],"Y54":[342.92,348.91,11.51,9.13],"AH54":[469.66,348.91,9.45,9.13],"AC55":[388.95,339.78,11.51,9.13],"G57":[117.62,321.52,17.84,9.13],"J57":[153.71,321.52,13.09,9.13],"S57":[271.89,321.52,23.02,9.13],"Z57":[354.43,321.52,195.98,9.13],"G60":[117.62,294.59,17.84,9.13],"I60":[144.98,294.59,8.73,9.13],"Q60":[245.31,294.59,26.58,9.13],"T60":[283.4,294.59,23.02,9.13],"W60":[319.9,294.59,23.02,9.13],"AB60":[377.44,294.59,53.7,9.13],"AH60":[469.66,294.59,80.75,9.13],"X63":[331.41,265.53,11.51,11.26],"Z63":[354.43,265.53,11.51,11.26],"AG63":[455.78,265.53,13.88,11.26],"AI63":[479.1,265.53,19.58,11.26],"J65":[153.71,247.27,13.09,9.13],"N65":[203.28,247.27,14.67,9.13],"AF65":[431.14,247.27,38.52,9.13],"AI65":[479.1,247.27,36.79,9.13],"AL65":[527.4,247.27,23.02,9.13],"J67":[153.71,229.02,13.09,9.13],"M67":[190.59,229.02,12.69,9.13],"Q67":[245.31,229.02,15.07,9.13],"D69":[85.08,210.76,11.51,9.13],"F69":[106.9,210.76,10.71,9.13],"I69":[144.98,210.76,8.73,9.13],"L69":[178.69,210.76,11.89,9.13],"O69":[217.95,210.76,13.09,9.13],"T69":[283.4,210.76,11.51,9.13],"AG69":[455.78,210.76,13.88,9.13],"AJ69":[498.69,210.76,17.2,9.13],"D71":[85.08,192.5,11.51,9.13],"F71":[106.9,192.5,10.71,9.13],"I71":[144.98,192.5,8.73,9.13],"L71":[178.69,192.5,11.89,9.13],"O71":[217.95,192.5,13.09,9.13],"T71":[283.4,192.5,11.51,9.13],"AG71":[455.78,192.5,13.88,9.13],"AK71":[515.89,192.5,34.52,9.13],"J73":[153.71,174.24,24.98,9.13],"M73":[190.59,174.24,27.36,9.13],"P73":[231.04,174.24,29.34,9.13],"AG73":[455.78,174.24,23.32,9.13],"P76":[231.04,147.31,14.27,9.13],"AB76":[377.44,147.31,11.51,9.13],"AH76":[469.66,147.31,9.45,9.13],"K78":[166.8,129.05,11.89,9.13],"R78":[260.39,129.05,11.51,9.13],"X78":[331.41,129.05,11.51,9.13],"AC78":[388.95,129.05,11.51,9.13],"AH78":[469.66,129.05,9.45,9.13],"K80":[166.8,107.6,11.89,13.24],"R80":[260.39,107.6,11.51,13.24],"V80":[306.42,107.6,13.49,13.24],"AC80":[388.95,107.6,11.51,13.24],"AG80":[455.78,107.6,94.63,13.24],"L82":[178.69,89.34,11.89,9.13],"R82":[260.39,89.34,11.51,9.13],"D84":[85.08,71.08,81.71,9.13],"K84":[166.8,71.08,128.11,9.13],"U84":[294.91,71.08,255.5,9.13],"H87":[135.45,44.15,18.26,9.13],"K87":[166.8,44.15,23.79,9.13],"N87":[203.28,44.15,27.76,9.13],"S87":[271.89,44.15,23.02,9.13],"K6":[166.8,761.96,153.11,10.96],"G63":[117.62,265.53,154.28,11.26]},"p1":{"E90":[81.87,801.97,11.07,9.8],"K90":[157.21,801.97,12.77,9.8],"O90":[212.12,801.97,14.04,9.8],"U90":[294.66,801.97,12.34,9.8],"Z90":[358.49,801.97,210.26,9.8],"L92":[169.99,782.37,12.77,9.8],"T92":[282.32,782.37,12.34,9.8],"Z92":[358.49,782.37,12.34,9.8],"AF92":[440.78,782.37,26.45,9.8],"AK92":[531.73,782.37,12.34,9.8],"L93":[169.99,772.58,12.77,9.8],"R93":[257.64,772.58,311.11,9.8],"K95":[157.21,752.98,12.77,9.8],"M95":[182.76,752.98,13.62,9.8],"S95":[269.98,752.98,12.34,9.8],"U95":[294.66,752.98,12.34,9.8],"AA95":[370.83,752.98,37.02,9.8],"AK95":[531.73,752.98,12.34,9.8],"AM95":[556.41,752.98,12.34,9.8],"J97":[143.17,733.39,14.04,9.8],"L97":[169.99,733.39,12.77,9.8],"O97":[212.12,733.39,109.36,9.8],"AB97":[383.17,733.39,24.68,9.8],"AE97":[420.63,733.39,46.61,9.8],"AH97":[482.13,733.39,61.95,9.8],"AB98":[383.17,723.59,24.68,9.8],"AE98":[420.63,723.59,46.61,9.8],"AH98":[482.13,723.59,61.95,9.8],"K100":[157.21,701.06,12.77,9.8],"M100":[182.76,701.06,13.62,9.8],"Q100":[241.47,701.06,16.17,9.8],"T100":[282.32,701.06,12.34,9.8],"Y100":[346.15,701.06,12.34,9.8],"AE100":[420.63,701.06,20.16,9.8],"AI100":[492.26,701.06,21.01,9.8],"AL100":[544.07,701.06,12.34,9.8],"AA101":[370.83,691.26,197.92,9.8],"K103":[157.21,671.67,12.77,9.8],"P103":[226.15,671.67,15.32,9.8],"U103":[294.66,671.67,12.34,9.8],"Z103":[358.49,671.67,12.34,9.8],"AE103":[420.63,671.67,20.16,9.8],"AJ103":[513.28,671.67,18.46,9.8],"K105":[157.21,652.07,12.77,9.8],"N105":[196.38,652.07,15.74,9.8],"S105":[269.98,652.07,170.8,9.8],"O107":[212.12,632.48,14.04,9.8],"S107":[269.98,632.48,12.34,9.8],"W107":[321.47,632.48,12.34,9.8],"AC107":[395.51,632.48,12.34,9.8],"AI107":[492.26,632.48,21.01,9.8],"L109":[169.99,612.88,12.77,9.8],"S109":[269.98,612.88,12.34,9.8],"Z109":[358.49,612.88,12.34,9.8],"AG109":[467.23,612.88,14.89,9.8],"N111":[196.38,593.29,15.74,9.8],"W111":[321.47,593.29,12.34,9.8],"AE111":[420.63,593.29,20.16,9.8],"AH111":[482.13,593.29,10.14,9.8],"L113":[169.99,573.7,12.77,9.8],"V113":[307.0,573.7,14.47,9.8],"AA113":[370.83,573.7,12.34,9.8],"AE113":[420.63,573.7,20.16,9.8],"AM113":[556.41,573.7,12.34,9.8],"V115":[307.0,554.1,14.47,9.8],"AA115":[370.83,554.1,12.34,9.8],"C117":[50.4,537.45,518.36,6.86],"C118":[50.4,530.59,518.36,6.86],"C119":[50.4,523.74,518.36,6.86],"C120":[50.4,516.88,518.36,6.86],"C121":[50.4,510.03,518.36,6.86],"C122":[50.4,503.17,518.36,6.86],"L139":[169.99,336.63,12.77,9.8],"N139":[196.38,336.63,15.74,9.8],"R139":[257.64,336.63,24.68,9.8],"U139":[294.66,336.63,26.81,9.8],"X139":[333.81,336.63,24.68,9.8],"AH139":[482.13,336.63,10.14,9.8],"AJ139":[513.28,336.63,18.46,9.8],"I141":[133.8,317.03,92.36,9.8],"S141":[269.98,317.03,88.51,9.8],"AE141":[420.63,317.03,148.13,9.8],"G143":[104.44,300.38,107.67,6.86],"W143":[321.47,300.38,12.34,6.86],"Y143":[346.15,300.38,12.34,6.86],"AC143":[395.51,300.38,12.34,6.86],"AF143":[440.78,300.38,26.45,6.86],"R145":[257.64,280.79,12.34,9.8],"W145":[321.47,280.79,12.34,9.8],"Z145":[358.49,280.79,12.34,9.8],"AJ145":[513.28,280.79,18.46,9.8],"E147":[81.87,261.19,11.07,9.8],"I147":[133.8,261.19,9.38,9.8],"L147":[169.99,261.19,12.77,9.8],"O147":[212.12,261.19,14.04,9.8],"U147":[294.66,261.19,12.34,9.8],"Y147":[346.15,261.19,12.34,9.8],"AC147":[395.51,261.19,12.34,9.8],"AK147":[531.73,261.19,12.34,9.8],"AE149":[420.63,241.6,20.16,9.8],"AE150":[420.63,231.8,20.16,9.8],"AE151":[420.63,222.01,20.16,9.8],"G151":[104.44,222.01,19.14,9.8],"O151":[212.12,222.01,14.04,9.8],"C126":[50.4,463.99,92.78,9.8],"J126":[143.17,463.99,26.81,9.8],"L126":[169.99,463.99,12.77,9.8],"M126":[182.76,463.99,13.62,9.8],"N126":[196.38,463.99,73.61,9.8],"S126":[269.98,463.99,88.51,9.8],"Z126":[358.49,463.99,37.02,9.8],"AC126":[395.51,463.99,12.34,9.8],"AD126":[407.85,463.99,12.77,9.8],"AE126":[420.63,463.99,46.61,9.8],"C127":[50.4,454.19,92.78,9.8],"J127":[143.17,454.19,26.81,9.8],"L127":[169.99,454.19,12.77,9.8],"M127":[182.76,454.19,13.62,9.8],"N127":[196.38,454.19,73.61,9.8],"S127":[269.98,454.19,88.51,9.8],"Z127":[358.49,454.19,37.02,9.8],"AC127":[395.51,454.19,12.34,9.8],"AD127":[407.85,454.19,12.77,9.8],"AE127":[420.63,454.19,46.61,9.8],"C128":[50.4,444.39,92.78,9.8],"J128":[143.17,444.39,26.81,9.8],"L128":[169.99,444.39,12.77,9.8],"M128":[182.76,444.39,13.62,9.8],"N128":[196.38,444.39,73.61,9.8],"S128":[269.98,444.39,88.51,9.8],"Z128":[358.49,444.39,37.02,9.8],"AC128":[395.51,444.39,12.34,9.8],"AD128":[407.85,444.39,12.77,9.8],"AE128":[420.63,444.39,46.61,9.8],"C129":[50.4,434.6,92.78,9.8],"J129":[143.17,434.6,26.81,9.8],"L129":[169.99,434.6,12.77,9.8],"M129":[182.76,434.6,13.62,9.8],"N129":[196.38,434.6,73.61,9.8],"S129":[269.98,434.6,88.51,9.8],"Z129":[358.49,434.6,37.02,9.8],"AC129":[395.51,434.6,12.34,9.8],"AD129":[407.85,434.6,12.77,9.8],"AE129":[420.63,434.6,46.61,9.8],"C130":[50.4,424.8,92.78,9.8],"J130":[143.17,424.8,26.81,9.8],"L130":[169.99,424.8,12.77,9.8],"M130":[182.76,424.8,13.62,9.8],"N130":[196.38,424.8,73.61,9.8],"S130":[269.98,424.8,88.51,9.8],"Z130":[358.49,424.8,37.02,9.8],"AC130":[395.51,424.8,12.34,9.8],"AD130":[407.85,424.8,12.77,9.8],"AE130":[420.63,424.8,46.61,9.8],"C131":[50.4,415.0,92.78,9.8],"J131":[143.17,415.0,26.81,9.8],"L131":[169.99,415.0,12.77,9.8],"M131":[182.76,415.0,13.62,9.8],"N131":[196.38,415.0,73.61,9.8],"S131":[269.98,415.0,88.51,9.8],"Z131":[358.49,415.0,37.02,9.8],"AC131":[395.51,415.0,12.34,9.8],"AD131":[407.85,415.0,12.77,9.8],"AE131":[420.63,415.0,46.61,9.8],"C132":[50.4,405.2,92.78,9.8],"J132":[143.17,405.2,26.81,9.8],"L132":[169.99,405.2,12.77,9.8],"M132":[182.76,405.2,13.62,9.8],"N132":[196.38,405.2,73.61,9.8],"S132":[269.98,405.2,88.51,9.8],"Z132":[358.49,405.2,37.02,9.8],"AC132":[395.51,405.2,12.34,9.8],"AD132":[407.85,405.2,12.77,9.8],"AE132":[420.63,405.2,46.61,9.8],"C133":[50.4,395.41,92.78,9.8],"J133":[143.17,395.41,26.81,9.8],"L133":[169.99,395.41,12.77,9.8],"M133":[182.76,395.41,13.62,9.8],"N133":[196.38,395.41,73.61,9.8],"S133":[269.98,395.41,88.51,9.8],"Z133":[358.49,395.41,37.02,9.8],"AC133":[395.51,395.41,12.34,9.8],"AD133":[407.85,395.41,12.77,9.8],"AE133":[420.63,395.41,46.61,9.8],"C134":[50.4,385.61,92.78,9.8],"J134":[143.17,385.61,26.81,9.8],"L134":[169.99,385.61,12.77,9.8],"M134":[182.76,385.61,13.62,9.8],"N134":[196.38,385.61,73.61,9.8],"S134":[269.98,385.61,88.51,9.8],"Z134":[358.49,385.61,37.02,9.8],"AC134":[395.51,385.61,12.34,9.8],"AD134":[407.85,385.61,12.77,9.8],"AE134":[420.63,385.61,46.61,9.8],"C135":[50.4,375.81,92.78,9.8],"J135":[143.17,375.81,26.81,9.8],"L135":[169.99,375.81,12.77,9.8],"M135":[182.76,375.81,13.62,9.8],"N135":[196.38,375.81,73.61,9.8],"S135":[269.98,375.81,88.51,9.8],"Z135":[358.49,375.81,37.02,9.8],"AC135":[395.51,375.81,12.34,9.8],"AD135":[407.85,375.81,12.77,9.8],"AE135":[420.63,375.81,46.61,9.8],"C136":[50.4,366.02,92.78,9.8],"J136":[143.17,366.02,26.81,9.8],"L136":[169.99,366.02,12.77,9.8],"M136":[182.76,366.02,13.62,9.8],"N136":[196.38,366.02,73.61,9.8],"S136":[269.98,366.02,88.51,9.8],"Z136":[358.49,366.02,37.02,9.8],"AC136":[395.51,366.02,12.34,9.8],"AD136":[407.85,366.02,12.77,9.8],"AE136":[420.63,366.02,46.61,9.8],"C137":[50.4,356.22,92.78,9.8],"J137":[143.17,356.22,26.81,9.8],"L137":[169.99,356.22,12.77,9.8],"M137":[182.76,356.22,13.62,9.8],"N137":[196.38,356.22,73.61,9.8],"S137":[269.98,356.22,88.51,9.8],"Z137":[358.49,356.22,37.02,9.8],"AC137":[395.51,356.22,12.34,9.8],"AD137":[407.85,356.22,12.77,9.8],"AE137":[420.63,356.22,46.61,9.8],"AG126":[467.23,463.99,101.52,9.8],"AG127":[467.23,454.19,101.52,9.8],"AG128":[467.23,444.39,101.52,9.8],"AG129":[467.23,434.6,101.52,9.8],"AG130":[467.23,424.8,101.52,9.8],"AG131":[467.23,415.0,101.52,9.8],"AG132":[467.23,405.2,101.52,9.8],"AG133":[467.23,395.41,101.52,9.8],"AG134":[467.23,385.61,101.52,9.8],"AG135":[467.23,375.81,101.52,9.8],"AG136":[467.23,366.02,101.52,9.8],"AG137":[467.23,356.22,101.52,9.8]},"p2":{"Z2":[462.11,799.7,28.88,16.5],"D6":[142.52,765.91,16.36,8.31],"E6":[158.88,765.91,14.44,8.31],"F6":[173.31,765.91,14.44,8.31],"G6":[187.75,765.91,14.44,8.31],"H6":[202.19,765.91,14.44,8.31],"I6":[216.63,765.91,14.44,8.31],"J6":[231.06,765.91,14.44,8.31],"K6":[245.5,765.91,14.44,8.31],"L6":[259.94,765.91,14.44,8.31],"V6":[404.36,765.91,101.06,8.31],"F8":[173.31,755.39,43.31,9.97],"I8":[216.63,755.39,86.63,9.97],"O8":[303.25,755.39,57.75,9.97],"S8":[361.0,755.39,72.23,9.97],"X8":[433.24,755.39,72.19,9.97],"G11":[187.75,733.24,28.88,11.07],"I11":[216.63,733.24,28.88,11.07],"K11":[245.5,733.24,28.88,11.07],"U11":[389.92,733.24,28.88,11.07],"W11":[418.8,733.24,28.88,11.07],"Y11":[447.67,733.24,28.88,11.07],"G13":[187.75,713.3,129.94,9.97],"S13":[361.0,713.3,144.42,9.97],"D16":[142.52,693.91,45.23,13.85],"G16":[187.75,693.91,43.31,13.85],"J16":[231.06,693.91,43.31,13.85],"M16":[274.38,693.91,43.31,13.85],"S16":[361.0,693.91,14.48,13.85],"T16":[375.49,693.91,14.44,13.85],"U16":[389.92,693.91,14.44,13.85],"V16":[404.36,693.91,14.44,13.85],"W16":[418.8,693.91,14.44,13.85],"X16":[433.24,693.91,14.44,13.85],"Y16":[447.67,693.91,14.44,13.85],"Z16":[462.11,693.91,14.44,13.85],"AA16":[476.55,693.91,14.44,13.85],"AB16":[490.99,693.91,14.44,13.85],"H18":[202.19,673.42,115.5,9.42],"S18":[361.0,673.42,144.42,9.42],"D20":[142.52,656.25,16.36,10.52],"F20":[173.31,656.25,14.44,10.52],"O20":[303.25,656.25,14.44,10.52],"P20":[317.69,656.25,14.44,10.52],"Q20":[332.13,656.25,28.88,10.52],"W20":[418.8,656.25,28.88,10.52],"Y20":[447.67,656.25,28.88,10.52],"AA20":[476.55,656.25,28.88,10.52],"F22":[173.31,633.33,144.38,13.5],"T22":[375.49,633.33,129.94,13.5],"D24":[142.52,613.18,45.23,13.5],"G24":[187.75,613.18,43.31,13.5],"J24":[231.06,613.18,43.31,13.5],"M24":[274.38,613.18,43.31,13.5],"S24":[361.0,613.18,14.48,13.5],"T24":[375.49,613.18,14.44,13.5],"U24":[389.92,613.18,14.44,13.5],"V24":[404.36,613.18,14.44,13.5],"W24":[418.8,613.18,14.44,13.5],"X24":[433.24,613.18,14.44,13.5],"Y24":[447.67,613.18,14.44,13.5],"Z24":[462.11,613.18,14.44,13.5],"AA24":[476.55,613.18,14.44,13.5],"AB24":[490.99,613.18,14.44,13.5],"F27":[173.31,589.82,72.19,9.97],"K27":[245.5,589.82,86.63,9.97],"Q27":[332.13,589.82,57.8,9.97],"U27":[389.92,589.82,115.5,9.97],"E29":[158.88,566.44,202.13,16.25],"V29":[404.36,566.44,101.06,16.25],"G31":[187.75,552.59,57.75,8.86],"K31":[245.5,552.59,86.63,8.86],"Q31":[332.13,552.59,57.8,8.86],"U31":[389.92,552.59,115.5,8.86],"E33":[158.88,529.15,346.55,16.25],"F35":[173.31,515.86,14.44,6.64],"H35":[202.19,515.86,14.44,6.64],"N35":[288.81,515.86,86.67,6.64],"W35":[418.8,515.86,28.88,6.64],"Y35":[447.67,515.86,28.88,6.64],"AA35":[476.55,515.86,28.88,6.64],"G37":[187.75,488.79,28.88,19.57],"I37":[216.63,488.79,28.88,19.57],"K37":[245.5,488.79,28.88,19.57],"Q38":[332.13,488.78,173.3,12.93],"G41":[187.75,468.27,14.44,6.75],"I41":[216.63,468.27,14.44,6.75],"M41":[274.38,468.27,14.44,6.75],"R41":[346.56,468.27,14.44,6.75],"T41":[375.49,468.27,14.44,6.75],"E43":[158.88,454.02,57.75,6.75],"M43":[274.38,454.02,14.44,6.75],"S43":[361.0,454.02,28.92,6.75],"U43":[389.92,454.02,28.88,6.75],"W43":[418.8,454.02,28.88,6.75],"G45":[187.75,440.14,14.44,6.75],"I45":[216.63,440.14,14.44,6.75],"U45":[389.92,440.14,72.19,6.75],"F48":[173.31,418.5,14.44,7.5],"H48":[202.19,418.5,14.44,7.5],"J49":[231.06,411.0,101.06,7.5],"Q49":[332.13,411.0,28.88,7.5],"S49":[361.0,411.0,28.92,7.5],"U49":[389.92,411.0,28.88,7.5],"W49":[418.8,411.0,28.88,7.5],"Y49":[447.67,411.0,28.88,7.5],"AA49":[476.55,411.0,28.88,7.5],"C51":[102.14,396.0,114.49,7.5],"J53":[231.06,378.53,115.5,9.97],"T53":[375.49,378.53,101.06,9.97],"C57":[102.14,345.29,100.05,9.97],"H57":[202.19,345.29,28.88,9.97],"J57":[231.06,345.29,28.88,9.97],"L57":[259.94,345.29,28.88,9.97],"N57":[288.81,345.29,14.44,9.97],"O57":[303.25,345.29,14.44,9.97],"F62":[173.31,298.21,14.44,9.97],"J62":[231.06,298.21,14.44,9.97],"O62":[303.25,298.21,14.44,9.97],"H63":[202.19,288.23,14.44,9.97],"U62":[389.92,298.21,115.5,9.97],"U63":[389.92,288.23,115.5,9.97],"E64":[158.88,278.26,332.11,9.97],"AB66":[490.99,260.53,14.44,9.97],"J69":[231.06,235.61,14.44,9.97],"J70":[231.06,225.63,14.44,9.97],"J71":[231.06,215.66,14.44,9.97],"Z69":[462.11,235.61,14.44,9.97],"Z70":[462.11,225.63,14.44,9.97],"Z71":[462.11,215.66,14.44,9.97],"L72":[259.94,207.9,28.88,7.76],"N72":[288.81,207.9,28.88,7.76],"P72":[317.69,207.9,28.88,7.76],"I74":[216.63,187.96,14.44,9.97],"L74":[259.94,187.96,14.44,9.97],"P74":[317.69,187.96,14.44,9.97],"F76":[173.31,168.01,14.44,9.97],"I76":[216.63,168.01,14.44,9.97],"S76":[361.0,168.01,158.86,9.97],"N77":[288.81,158.04,231.05,9.97],"H78":[202.19,148.07,14.44,9.97],"H79":[202.19,138.09,14.44,9.97],"H80":[202.19,128.12,14.44,9.97],"M79":[274.38,138.09,14.44,9.97],"P79":[317.69,138.09,14.44,9.97],"S79":[361.0,138.09,14.48,9.97],"M81":[274.38,118.15,14.44,9.97],"S81":[361.0,118.15,14.48,9.97],"W81":[418.8,118.15,14.44,9.97],"AA81":[476.55,118.15,14.44,9.97]}};

function sanitizePdfText(val) {
  return String(val ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncarAlAncho(font, texto, size, maxWidth) {
  let out = texto;
  while (out.length > 0 && font.widthOfTextAtSize(out, size) > maxWidth) {
    out = out.slice(0, -1);
  }
  return out;
}

function dividirLineasPdf(font, texto, size, maxWidth, maxLines) {
  const words = texto.split(' ').filter(Boolean);
  const lines = [];
  let cur = '';

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const cand = cur ? `${cur} ${w}` : w;
    if (font.widthOfTextAtSize(cand, size) <= maxWidth) {
      cur = cand;
    } else if (!cur) {
      lines.push(truncarAlAncho(font, w, size, maxWidth));
      if (lines.length >= maxLines) return lines;
    } else {
      lines.push(cur);
      if (lines.length >= maxLines) return lines;
      cur = w;
    }
  }
  if (cur && lines.length < maxLines) {
    lines.push(truncarAlAncho(font, cur, size, maxWidth));
  }
  return lines.slice(0, maxLines);
}

function createPdfStamper(pages, boldFont) {
  const boxMaps = [BOXES.p0, BOXES.p1, BOXES.p2];

  const getBox = (pageIdx, ref) => boxMaps[pageIdx]?.[ref] || null;

  const txt = (pageIdx, ref, val, opts = {}) => {
    const safe = sanitizePdfText(val);
    if (!safe) return;
    const box = getBox(pageIdx, ref);
    if (!box) return;

    const [x, y, w, h] = box;
    const padLeft = opts.padLeft || 0;
    const padRight = opts.padRight ?? 3;
    const availW = Math.max(4, w - padLeft - padRight);
    const maxFs = opts.fontSize || Math.min(7.8, Math.max(4.8, h * 0.72));
    const minFs = opts.minSize || 3.8;

    let fs = maxFs;
    while (fs > minFs && boldFont.widthOfTextAtSize(safe, fs) > availW) {
      fs = +(fs - 0.25).toFixed(2);
    }

    const finalStr = truncarAlAncho(boldFont, safe, fs, availW);
    if (!finalStr) return;

    const tw = boldFont.widthOfTextAtSize(finalStr, fs);
    const capH = boldFont.heightAtSize(fs, { descender: false });
    const align = opts.align || 'center';

    let drawX = x + padLeft + 1.5;
    if (align === 'center') {
      drawX = x + padLeft + Math.max(0, (availW - tw) / 2);
    } else if (align === 'right') {
      drawX = x + padLeft + Math.max(0, availW - tw);
    }
    const drawY = y + Math.max(0.5, (h - capH) / 2);

    pages[pageIdx].drawText(finalStr, {
      x: drawX,
      y: drawY,
      size: fs,
      font: boldFont
    });
  };

  const wrap = (pageIdx, ref, val, maxLines = 2, opts = {}) => {
    const safe = sanitizePdfText(val);
    if (!safe) return;
    const box = getBox(pageIdx, ref);
    if (!box) return;

    const [x, y, w, h] = box;
    const padLeft = opts.padLeft || 0;
    const padRight = opts.padRight ?? 6;
    const availW = Math.max(6, w - padLeft - padRight);
    const baseMax = opts.fontSize || Math.min(7.4, Math.max(4.6, h * 0.68));
    if (boldFont.widthOfTextAtSize(safe, baseMax) <= availW || maxLines <= 1) {
      txt(pageIdx, ref, safe, opts);
      return;
    }

    const minFs = opts.minSize || 3.5;
    let fs = Math.min(baseMax, (h - 1.0) / (maxLines * 1.08));
    fs = Math.max(minFs, +fs.toFixed(2));
    let lines = dividirLineasPdf(boldFont, safe, fs, availW, maxLines);

    // Ajustar tamaño ligeramente si faltó texto en la última línea y aún se puede encoger
    let fullChars = lines.join(' ').length;
    while (fullChars < safe.length && fs > minFs) {
      const nextFs = +(fs - 0.25).toFixed(2);
      if (nextFs < minFs) break;
      const tryLines = dividirLineasPdf(boldFont, safe, nextFs, availW, maxLines);
      fs = nextFs;
      lines = tryLines;
      fullChars = lines.join(' ').length;
      if (fullChars >= safe.length) break;
    }

    const lineGap = fs * 1.12;
    const capH = boldFont.heightAtSize(fs, { descender: false });
    const blockH = capH + (lines.length - 1) * lineGap;
    const topBaseline = y + (h + blockH) / 2 - capH;
    const align = opts.align || 'center';

    lines.forEach((ln, idx) => {
      const tw = boldFont.widthOfTextAtSize(ln, fs);
      const drawX = align === 'center'
        ? x + padLeft + Math.max(1, (availW - tw) / 2)
        : x + padLeft + 2;
      const drawY = topBaseline - idx * lineGap;
      pages[pageIdx].drawText(ln, {
        x: drawX,
        y: drawY,
        size: fs,
        font: boldFont
      });
    });
  };

  const drawLines = (pageIdx, refs, val, opts = {}) => {
    const safe = sanitizePdfText(val);
    if (!safe || !refs.length) return;
    const firstBox = getBox(pageIdx, refs[0]);
    if (!firstBox) return;
    const padLeft = opts.padLeft ?? 2;
    const padRight = opts.padRight ?? 14;
    const fs = opts.fontSize || 6.2;
    const availW = Math.max(12, firstBox[2] - padLeft - padRight);
    const lines = dividirLineasPdf(boldFont, safe, fs, availW, refs.length);
    for (let i = 0; i < lines.length && i < refs.length; i++) {
      txt(pageIdx, refs[i], lines[i], { align: 'left', fontSize: fs, minSize: opts.minSize || 3.8, padLeft, padRight });
    }
  };

  const chk = (pageIdx, ref, isChecked, opts = {}) => {
    if (!isChecked) return;
    const box = getBox(pageIdx, ref);
    if (!box) return;
    const [x, y, w, h] = box;
    const fs = opts.fontSize || Math.min(7.8, Math.max(5.0, Math.min(w, h) * 0.66));
    const tw = boldFont.widthOfTextAtSize('X', fs);
    const capH = boldFont.heightAtSize(fs, { descender: false });
    const drawX = x + Math.max(0.5, (w - tw) / 2);
    const drawY = y + Math.max(0.5, (h - capH) / 2);
    pages[pageIdx].drawText('X', {
      x: drawX,
      y: drawY,
      size: fs,
      font: boldFont
    });
  };

  return { txt, wrap, drawLines, chk };
}

function drawGeneralAnverso({ txt, wrap, drawLines, chk }, datosObj, ctx) {
  const { up } = ctx;
  const p = 0;

  wrap(p, 'V4', up(datosObj.diagnostico_cie10), 1, { fontSize: 6.8 });
  wrap(p, 'K6', ctx.estabUp, 2, { minSize: 4.0, fontSize: 7.4 });
  txt(p, 'AC6', ctx.fa.diaPad);
  txt(p, 'AF6', ctx.fa.mesPad);
  txt(p, 'AJ6', ctx.fa.ano);
  txt(p, 'L8', ctx.provEstUp);
  txt(p, 'Q8', ctx.cantEstUp);
  txt(p, 'Z8', ctx.parrEstUp);

  txt(p, 'E11', ctx.ape1);
  txt(p, 'N11', ctx.ape2);
  txt(p, 'T11', ctx.nom1);
  txt(p, 'Z11', ctx.nom2);
  chk(p, 'AL11', ctx.sexoUp === 'MASCULINO');
  chk(p, 'AM11', ctx.sexoUp === 'FEMENINO');

  txt(p, 'D14', ctx.edadAnos);
  txt(p, 'G14', ctx.edadMeses);
  txt(p, 'J14', ctx.edadDias);
  txt(p, 'Q14', up(datosObj.estado_civil));
  txt(p, 'X14', up(datosObj.etnia));
  txt(p, 'AF14', up(datosObj.escolaridad));
  txt(p, 'F16', up(datosObj.ocupacion), { align: 'left' });
  txt(p, 'AD16', datosObj.telefono || '');

  txt(p, 'I18', ctx.provRes);
  txt(p, 'S18', ctx.cantRes);
  txt(p, 'AC18', ctx.parrRes);
  wrap(p, 'I20', ctx.dirCompletaRes, 2, { align: 'left', fontSize: 6.8, minSize: 3.4 });
  txt(p, 'M22', ctx.repNombreCompleto, { align: 'left' });

  txt(p, 'S24', datosObj.hora_inicio_sintomas || '');
  txt(p, 'V24', ctx.fs.diaPad);
  txt(p, 'Y24', ctx.fs.mesPad);
  txt(p, 'AB24', ctx.fs.ano);

  txt(p, 'S26', datosObj.hora_sintoma_relevante || '');
  txt(p, 'V26', ctx.fr.diaPad);
  txt(p, 'Y26', ctx.fr.mesPad);
  txt(p, 'AB26', ctx.fr.ano);
  txt(p, 'AG26', datosObj.num_dias_sintomas || '');
  txt(p, 'L27', up(datosObj.cual_sintoma), { align: 'left' });

  const mapSintomas = {
    M29: 'adenopatias', M30: 'alt_neuro_periferico', M31: 'alt_neuro_central', M32: 'anorexia',
    M33: 'apnea', M34: 'artralgia', M35: 'ascitis', M36: 'cefalea',
    V29: 'cianosis', V30: 'convulsiones', V31: 'deshidratacion', V32: 'diarrea',
    V33: 'dif_respiratoria', V34: 'dolor_abdominal', V35: 'dolor_garganta', V36: 'erupcion',
    AE29: 'escalofrios', AE30: 'espasmo', AE31: 'estridor', AE32: 'fiebre',
    AE33: 'ictericia', AE34: 'mialgias', AE35: 'nauseas', AE36: 'paralisis',
    AM29: 'prurito', AM30: 'rigidez', AM31: 'sangrados', AM32: 'tos',
    AM33: 'trismus', AM34: 'vision_borrosa', AM35: 'oncocercomas', AM36: 'sudoracion'
  };
  Object.entries(mapSintomas).forEach(([ref, key]) => {
    chk(p, ref, Boolean(datosObj[key]));
  });
  txt(p, 'H37', up(datosObj.otros_signos), { align: 'left' });

  const caracTxt = up(datosObj.aplica_caracterizar_signos) === 'SI' ? up(datosObj.caracterizar_signos) : '';
  drawLines(p, Array.from({ length: 10 }, (_, i) => `C${40 + i}`), caracTxt, { fontSize: 6.2, padRight: 14 });

  const tratSi = up(datosObj.recibio_tratamiento) === 'SI';
  chk(p, 'I51', tratSi);
  chk(p, 'K51', up(datosObj.recibio_tratamiento) === 'NO');
  txt(p, 'P51', tratSi ? up(datosObj.especificar_tratamiento) : '', { align: 'left' });
  txt(p, 'AJ51', tratSi ? up(datosObj.tiempo_tratamiento) : '');

  const evoUp = up(datosObj.evolucion);
  chk(p, 'L53', evoUp === 'MEJORÓ' || evoUp === 'MEJORO');
  chk(p, 'L54', evoUp === 'IGUALES CONDICIONES');
  chk(p, 'L55', evoUp === 'EMPEORÓ' || evoUp === 'EMPEORO');

  const lugTUp = up(datosObj.lugar_tratamiento);
  chk(p, 'Y53', tratSi && lugTUp === 'DOMICILIO');
  chk(p, 'AH53', tratSi && lugTUp === 'UNIDADES DE SALUD DEL MSP');
  chk(p, 'Y54', tratSi && lugTUp === 'FARMACIA');
  chk(p, 'AH54', tratSi && lugTUp.includes('SECTOR P'));
  chk(p, 'AC55', tratSi && lugTUp === 'UNIDADES DE SALUD PRIVADAS');

  const ctrlUp = up(datosObj.asistio_controles);
  chk(p, 'G57', tratSi && ctrlUp === 'SI');
  chk(p, 'J57', tratSi && ctrlUp === 'NO');
  txt(p, 'S57', (tratSi && ctrlUp === 'SI') ? (datosObj.cuantos_controles || '') : '');
  txt(p, 'Z57', tratSi ? up(datosObj.quien_receto) : '', { align: 'left' });

  const hospSi = ctx.hospUp === 'SI';
  chk(p, 'G60', hospSi);
  chk(p, 'I60', ctx.hospUp === 'NO');
  txt(p, 'Q60', hospSi ? ctx.fh.diaPad : '');
  txt(p, 'T60', hospSi ? ctx.fh.mesPad : '');
  txt(p, 'W60', hospSi ? ctx.fh.ano : '');
  txt(p, 'AB60', hospSi ? ctx.hcEfectiva : '');
  txt(p, 'AH60', hospSi ? up(datosObj.servicio_hosp) : '');
  txt(p, 'G63', hospSi ? up(datosObj.nombre_hospital) : '', { align: 'left', padRight: 10, minSize: 3.4, fontSize: 7.4 });
  chk(p, 'X63', hospSi && ctx.redPrivUp === 'SI');
  chk(p, 'Z63', hospSi && ctx.redPrivUp === 'NO');
  chk(p, 'AG63', hospSi && ctx.uciUp === 'SI');
  chk(p, 'AI63', hospSi && ctx.uciUp === 'NO');

  chk(p, 'J65', ctx.condEgUp === 'VIVO');
  chk(p, 'N65', ctx.esFallecido);
  txt(p, 'AF65', ctx.esFallecido ? ctx.ff.diaPad : '');
  txt(p, 'AI65', ctx.esFallecido ? ctx.ff.mesPad : '');
  txt(p, 'AL65', ctx.esFallecido ? ctx.ff.ano : '');

  const vacUp = up(datosObj.antecedente_vacunal);
  chk(p, 'J67', vacUp === 'SI');
  chk(p, 'M67', vacUp === 'NO');
  chk(p, 'Q67', vacUp === 'DESCONOCE');
  const mapVac = {
    D69: 'bcg', F69: 'hb', I69: 'rota', L69: 'opv',
    O69: 'penta', T69: 'influenza', AG69: 'neumococo_conj', AJ69: 'sr',
    D71: 'fa', F71: 'dt', I71: 'dpt', L71: 'dt_adulto',
    O71: 'srp', T71: 'varicela', AG71: 'neumococo_poli'
  };
  if (vacUp === 'SI') {
    Object.entries(mapVac).forEach(([ref, k]) => chk(p, ref, Boolean(datosObj[k])));
    txt(p, 'AK71', up(datosObj.otras_vacunas), { align: 'left' });
    txt(p, 'J73', ctx.fv.diaPad);
    txt(p, 'M73', ctx.fv.mesPad);
    txt(p, 'P73', ctx.fv.ano);
    txt(p, 'AG73', up(datosObj.num_dosis));

    const fInfoUp = up(datosObj.fuente_info);
    chk(p, 'P76', fInfoUp.includes('TARJETA'));
    chk(p, 'AB76', fInfoUp.includes('REGISTRO'));
    chk(p, 'AH76', fInfoUp === 'VERBAL');
  }

  chk(p, 'K78', !ctx.expNinguno && datosObj.exp_animal_vivo);
  chk(p, 'R78', !ctx.expNinguno && datosObj.exp_animal_muerto);
  chk(p, 'X78', !ctx.expNinguno && datosObj.exp_agua_suelo);
  chk(p, 'AC78', !ctx.expNinguno && datosObj.exp_basurales);
  chk(p, 'AH78', ctx.expNinguno);

  chk(p, 'K80', !ctx.expNinguno && datosObj.exp_metanol);
  chk(p, 'R80', !ctx.expNinguno && datosObj.exp_persona_sint);
  chk(p, 'V80', !ctx.expNinguno && datosObj.exp_alimentos);
  chk(p, 'AC80', !ctx.expNinguno && datosObj.exp_plaguicidas);
  txt(p, 'AG80', !ctx.expNinguno ? up(datosObj.exp_otros) : '', { align: 'left' });

  chk(p, 'L82', !ctx.expNinguno && datosObj.exp_metales_pesados);
  chk(p, 'R82', !ctx.expNinguno && datosObj.exp_solventes);

  txt(p, 'D84', !ctx.expNinguno ? up(datosObj.lugar_contacto) : '', { align: 'center', padRight: 6, minSize: 3.4 });
  txt(p, 'K84', !ctx.expNinguno ? up(datosObj.forma_contacto) : '', { align: 'center', padRight: 6, minSize: 3.4 });
  txt(p, 'U84', !ctx.expNinguno ? up(datosObj.origen_objeto) : '', { align: 'left', padRight: 6, minSize: 3.4 });
  txt(p, 'H87', !ctx.expNinguno ? ctx.fc.diaPad : '');
  txt(p, 'K87', !ctx.expNinguno ? ctx.fc.mesPad : '');
  txt(p, 'N87', !ctx.expNinguno ? ctx.fc.ano : '');
  txt(p, 'S87', !ctx.expNinguno ? (datosObj.hora_contacto || '') : '');
}

function drawGeneralReverso({ txt, wrap, drawLines, chk }, datosObj, ctx) {
  const { up } = ctx;
  const p = 1;

  const habAgua = !ctx.expNinguno && (datosObj.exp_agua_suelo || datosObj.exp_alimentos);
  const esProcStd = ['CASA', 'RESTAURANTE', 'CALLE', 'REUNIÓN SOCIAL', 'REUNION SOCIAL'].includes(ctx.procAguaVal);
  chk(p, 'E90', habAgua && ctx.procAguaVal === 'CASA');
  chk(p, 'K90', habAgua && ctx.procAguaVal === 'RESTAURANTE');
  chk(p, 'O90', habAgua && ctx.procAguaVal === 'CALLE');
  chk(p, 'U90', habAgua && (ctx.procAguaVal === 'REUNIÓN SOCIAL' || ctx.procAguaVal === 'REUNION SOCIAL'));
  txt(p, 'Z90', (habAgua && ctx.procAguaVal && !esProcStd) ? ctx.procAguaVal : '', { align: 'left' });

  const esTipoStd = [
    'OCUPACIONAL', 'DESCONOCIDA', 'INTENCIONAL SUICIDA', 'INTENTO SUICIDA',
    'INTENCIONAL HOMICIDA', 'INTENTO HOMICIDA', 'REACCIÓN ADVERSA', 'REACCION ADVERSA', 'ACCIDENTAL'
  ].includes(ctx.tipoExpVal);
  chk(p, 'L92', !ctx.expNinguno && ctx.tipoExpVal === 'OCUPACIONAL');
  chk(p, 'T92', !ctx.expNinguno && ctx.tipoExpVal === 'DESCONOCIDA');
  chk(p, 'Z92', !ctx.expNinguno && (ctx.tipoExpVal === 'INTENCIONAL SUICIDA' || ctx.tipoExpVal === 'INTENTO SUICIDA'));
  chk(p, 'AF92', !ctx.expNinguno && (ctx.tipoExpVal === 'INTENCIONAL HOMICIDA' || ctx.tipoExpVal === 'INTENTO HOMICIDA'));
  chk(p, 'AK92', !ctx.expNinguno && (ctx.tipoExpVal === 'REACCIÓN ADVERSA' || ctx.tipoExpVal === 'REACCION ADVERSA'));
  chk(p, 'L93', !ctx.expNinguno && ctx.tipoExpVal === 'ACCIDENTAL');
  txt(p, 'R93', (!ctx.expNinguno && ctx.tipoExpVal && !esTipoStd) ? ctx.tipoExpVal : '', { align: 'left' });

  chk(p, 'K95', up(datosObj.transfusion) === 'SI');
  chk(p, 'M95', up(datosObj.transfusion) === 'NO');
  chk(p, 'S95', ctx.sexoUp !== 'MASCULINO' && ctx.embUp === 'SI');
  chk(p, 'U95', ctx.sexoUp !== 'MASCULINO' && ctx.embUp === 'NO');
  txt(p, 'AA95', ctx.semGest);
  chk(p, 'AK95', up(datosObj.quimioterapia) === 'SI');
  chk(p, 'AM95', up(datosObj.quimioterapia) === 'NO');

  chk(p, 'J97', ctx.viajeSi);
  chk(p, 'L97', up(datosObj.realizo_viaje) === 'NO');
  txt(p, 'O97', ctx.viajeSi ? ctx.lugarViajeUp : '', { align: 'left' });
  txt(p, 'AB97', ctx.viajeSi ? ctx.fvd.diaPad : '');
  txt(p, 'AE97', ctx.viajeSi ? ctx.fvd.mesPad : '');
  txt(p, 'AH97', ctx.viajeSi ? ctx.fvd.ano : '');
  txt(p, 'AB98', ctx.viajeSi ? ctx.fvh.diaPad : '');
  txt(p, 'AE98', ctx.viajeSi ? ctx.fvh.mesPad : '');
  txt(p, 'AH98', ctx.viajeSi ? ctx.fvh.ano : '');

  const otrosEnfSi = up(datosObj.otros_enfermos) === 'SI';
  const dondeUp = up(datosObj.donde_enfermos).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  chk(p, 'K100', otrosEnfSi);
  chk(p, 'M100', up(datosObj.otros_enfermos) === 'NO');
  chk(p, 'Q100', otrosEnfSi && dondeUp === 'CASA');
  chk(p, 'T100', otrosEnfSi && dondeUp === 'BARRIO');
  chk(p, 'Y100', otrosEnfSi && dondeUp.includes('TRABAJO'));
  chk(p, 'AE100', otrosEnfSi && dondeUp.includes('ESTABLECIMIENTO'));
  chk(p, 'AI100', otrosEnfSi && dondeUp === 'DESCONOCIDO');
  chk(p, 'AL100', otrosEnfSi && dondeUp === 'OTRO');
  if (otrosEnfSi && dondeUp === 'OTRO' && datosObj.donde_enfermos_otro) {
    txt(p, 'AA101', up(datosObj.donde_enfermos_otro), { align: 'left', padLeft: 12 });
  }

  chk(p, 'K103', ctx.tipoCasoUp === 'AUTOCTONO');
  chk(p, 'P103', ctx.tipoCasoUp === 'IMPORTADO');
  chk(p, 'U103', ctx.tipoCasoUp === 'INTRODUCIDO');
  chk(p, 'Z103', ctx.tipoCasoUp === 'INDICATIVO');
  chk(p, 'AE103', ctx.tipoCasoUp === 'INDUCIDO');
  chk(p, 'AJ103', ctx.tipoCasoUp === 'NO APLICA');

  const comorSi = up(datosObj.comorbilidades) === 'SI';
  chk(p, 'K105', comorSi);
  chk(p, 'N105', up(datosObj.comorbilidades) === 'NO');
  txt(p, 'S105', comorSi ? up(datosObj.especificar_comor) : '', { align: 'left' });

  const mapHep = {
    O107: 'hep_fr_madre_vhb', S107: 'hep_fr_transfusiones', W107: 'hep_fr_hemodialisis',
    AC107: 'hep_fr_trasplante', AI107: 'hep_fr_drogas',
    L109: 'hep_fr_tatuajes', S109: 'hep_fr_sexo_hombres', Z109: 'hep_fr_sexo_mujeres', AG109: 'hep_fr_sexo_hm',
    N111: 'hep_fr_pinchazos', W111: 'hep_fr_cepillos', AE111: 'hep_fr_madre_vhc', AH111: 'hep_fr_cirugias',
    L113: 'hep_fr_dentales',
    V113: 'hep_mt_materno', AA113: 'hep_mt_horizontal', AE113: 'hep_mt_sexual', AM113: 'hep_mt_transfusiones',
    V115: 'hep_mt_percutanea', AA115: 'hep_mt_nosocomial'
  };
  Object.entries(mapHep).forEach(([ref, k]) => chk(p, ref, ctx.hepAplica && Boolean(datosObj[k])));

  const partesFactores = [
    up(datosObj.carac_factores),
    up(datosObj.obs_epidemiologicas),
    ctx.hepAplica ? up(datosObj.hep_otros_txt) : ''
  ].filter(Boolean).join(' | ');
  drawLines(p, Array.from({ length: 6 }, (_, i) => `C${117 + i}`), partesFactores, { fontSize: 6.0, padRight: 8 });

  for (let i = 0; i < ctx.todosContactos.length; i++) {
    const r2 = 126 + i;
    const c = ctx.todosContactos[i] || {};
    const hasNom = Boolean(c.nombre && String(c.nombre).trim());
    if (!hasNom) continue;
    const cSexo = up(c.sexo);
    const dirVal = up(c.dir !== undefined ? c.dir : c.direccion);
    const enfermoSi = up(c.enfermo) === 'SI';
    wrap(p, `C${r2}`, up(c.nombre), 2, { align: 'left', fontSize: 5.2, minSize: 3.5, padRight: 4 });
    txt(p, `J${r2}`, c.edad || '', { fontSize: 5.5 });
    chk(p, `L${r2}`, cSexo === 'M', { fontSize: 5.8 });
    chk(p, `M${r2}`, cSexo === 'F', { fontSize: 5.8 });
    wrap(p, `N${r2}`, up(c.relacion), 2, { align: 'center', fontSize: 5.2, minSize: 3.5, padRight: 4 });
    wrap(p, `S${r2}`, dirVal, 2, { align: 'left', fontSize: 5.0, minSize: 3.4, padRight: 4 });
    wrap(p, `Z${r2}`, up(c.lugar), 2, { align: 'center', fontSize: 5.0, minSize: 3.4, padRight: 4 });
    chk(p, `AC${r2}`, enfermoSi, { fontSize: 5.8 });
    chk(p, `AD${r2}`, !enfermoSi, { fontSize: 5.8 });
    if (enfermoSi) {
      txt(p, `AE${r2}`, c.fecha || '', { fontSize: 5.1, minSize: 3.6, padRight: 2 });
      wrap(p, `AG${r2}`, up(c.obs), 2, { align: 'left', fontSize: 5.0, minSize: 3.4, padRight: 4 });
    }
  }

  chk(p, 'L139', ctx.muestraSi);
  chk(p, 'N139', up(datosObj.muestra) === 'NO');
  txt(p, 'R139', ctx.muestraSi ? ctx.fm.diaPad : '');
  txt(p, 'U139', ctx.muestraSi ? ctx.fm.mesPad : '');
  txt(p, 'X139', ctx.muestraSi ? ctx.fm.ano : '');
  chk(p, 'AH139', ctx.muestraSi && up(datosObj.antes_tratamiento) === 'SI');
  chk(p, 'AJ139', ctx.muestraSi && up(datosObj.antes_tratamiento) === 'NO');

  txt(p, 'I141', ctx.muestraSi ? [ctx.resUp, up(datosObj.agente)].filter(Boolean).join(' - ') : '', { align: 'left' });
  txt(p, 'S141', ctx.muestraSi ? up(datosObj.tecnica) : '', { align: 'left' });
  txt(p, 'AE141', ctx.muestraSi ? up(datosObj.tipo_muestra) : '', { align: 'left' });
  txt(p, 'G143', ctx.muestraSi ? ctx.resUp : '');

  chk(p, 'W143', ctx.hospUp === 'SI' && ctx.uciUp !== 'SI');
  chk(p, 'Y143', ctx.hospUp === 'SI' && ctx.uciUp === 'SI');
  chk(p, 'AC143', ctx.hospUp === 'NO' && Boolean(datosObj.fecha_atencion));

  chk(p, 'R145', ctx.condEgUp === 'VIVO');
  chk(p, 'W145', ctx.condEgUp === 'CON DISCAPACIDAD');
  chk(p, 'Z145', ctx.esFallecido);

  chk(p, 'AJ145', ctx.resUp === 'NEGATIVO');
  chk(p, 'E147', ctx.resUp === 'DUDOSO' || ctx.resUp === 'NO CONCLUYENTE');
  chk(p, 'I147', ctx.resUp === 'POSITIVO' || ctx.confUp !== '');

  chk(p, 'L147', ctx.hepAplica && ctx.hepExpoUp.includes('CON RIESGO'));
  chk(p, 'O147', ctx.hepAplica && ctx.hepExpoUp.includes('SIN RIESGO'));

  chk(p, 'U147', ctx.esaviAplica && ctx.esaviClasifUp.includes('VACUNA'));
  chk(p, 'Y147', ctx.esaviAplica && ctx.esaviClasifUp.includes('COINCIDENTE'));
  chk(p, 'AC147', ctx.esaviAplica && ctx.esaviClasifUp.includes('NO CONCL'));
  chk(p, 'AK147', ctx.esaviAplica && (ctx.esaviClasifUp.includes('ESTRATEGIA') || ctx.esaviClasifUp.includes('PROGRAMA')));

  chk(p, 'AE149', ctx.confUp.includes('LAB'));
  chk(p, 'AE150', ctx.confUp.includes('CL'));
  chk(p, 'AE151', ctx.confUp.includes('NEXO'));

  chk(p, 'G151', ctx.tipoBroteUp.includes('AISLADO'));
  chk(p, 'O151', ctx.tipoBroteUp.includes('BROTE'));
}

function drawGeneralEpi1({ txt, wrap, chk }, datosObj, ctx) {
  const { up } = ctx;
  const p = 2;
  const colsCedula = ['S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z', 'AA', 'AB'];

  txt(p, 'Z2', ctx.semanaEpi, { fontSize: 9.0 });

  chk(p, 'D6', ctx.instUp === 'MSP' || ctx.instUp.includes('SALUD PUBLICA') || ctx.instUp.includes('SALUD PÚBLICA'));
  chk(p, 'E6', ctx.instUp === 'IESS' || ctx.instUp.includes('SEGURIDAD SOCIAL'));
  chk(p, 'F6', ctx.instUp === 'FFAA' || ctx.instUp === 'ISSFA' || ctx.instUp.includes('FUERZAS ARMADAS'));
  chk(p, 'G6', ctx.instUp === 'POL' || ctx.instUp === 'ISSPOL' || ctx.instUp.includes('POLIC'));
  chk(p, 'H6', ctx.instUp.includes('JBG') || ctx.instUp.includes('BENEFICENCIA'));
  chk(p, 'I6', ctx.instUp === 'MEC' || ctx.instUp.includes('EDUCAC'));
  chk(p, 'J6', ctx.instUp === 'DRS');
  chk(p, 'K6', ctx.instUp.includes('PRIV'));
  chk(p, 'L6', ctx.instUp === 'ONG' || ctx.instUp.includes('FUNDAC'));

  wrap(p, 'V6', ctx.estabUp, 2, { minSize: 4.0 });
  txt(p, 'F8', ctx.zonaNum);
  txt(p, 'I8', ctx.provEstUp);
  txt(p, 'O8', ctx.cantEstUp);
  txt(p, 'S8', ctx.parrEstUp);
  txt(p, 'X8', ctx.distrito);

  txt(p, 'G11', ctx.fa.diaPad);
  txt(p, 'I11', ctx.fa.mesPad);
  txt(p, 'K11', ctx.fa.ano);
  txt(p, 'U11', ctx.fa.diaPad);
  txt(p, 'W11', ctx.fa.mesPad);
  txt(p, 'Y11', ctx.fa.ano);

  txt(p, 'G13', ctx.medicoNombre, { align: 'left' });
  txt(p, 'S13', ctx.medicoCargo);

  txt(p, 'D16', ctx.ape1);
  txt(p, 'G16', ctx.ape2);
  txt(p, 'J16', ctx.nom1);
  txt(p, 'M16', ctx.nom2);
  colsCedula.forEach((col, idx) => {
    if (ctx.ced[idx]) txt(p, `${col}16`, ctx.ced[idx], { fontSize: 8.0 });
  });

  txt(p, 'H18', ctx.hc);
  txt(p, 'S18', up(datosObj.nacionalidad));

  chk(p, 'D20', ctx.sexoUp === 'MASCULINO');
  chk(p, 'F20', ctx.sexoUp === 'FEMENINO');
  txt(p, 'O20', ctx.fn.diaPad);
  txt(p, 'P20', ctx.fn.mesPad);
  txt(p, 'Q20', ctx.fn.ano);
  txt(p, 'W20', ctx.edadAnos);
  txt(p, 'Y20', ctx.edadMeses);
  txt(p, 'AA20', ctx.edadDias);

  txt(p, 'F22', up(datosObj.ocupacion), { align: 'left' });
  txt(p, 'T22', up(datosObj.etnia));

  txt(p, 'D24', ctx.repNomParts.ape1);
  txt(p, 'G24', ctx.repNomParts.ape2);
  txt(p, 'J24', ctx.repNomParts.nom1);
  txt(p, 'M24', ctx.repNomParts.nom2);
  colsCedula.forEach((col, idx) => {
    if (ctx.cedRep[idx]) txt(p, `${col}24`, ctx.cedRep[idx], { fontSize: 8.0 });
  });

  txt(p, 'F27', ctx.paisRes);
  txt(p, 'K27', ctx.provRes);
  txt(p, 'Q27', ctx.cantRes);
  txt(p, 'U27', ctx.parrRes);
  wrap(p, 'E29', ctx.dirCompletaRes, 2, { align: 'left', fontSize: 6.5, minSize: 3.6 });
  txt(p, 'V29', datosObj.telefono || '');

  txt(p, 'G31', ctx.paisProb);
  txt(p, 'K31', ctx.provProb);
  txt(p, 'Q31', ctx.cantProb);
  txt(p, 'U31', ctx.parrProb);
  wrap(p, 'E33', ctx.dirProb, 2, { align: 'left', fontSize: 6.5, minSize: 3.6 });

  chk(p, 'F35', ctx.viajeSi);
  chk(p, 'H35', up(datosObj.realizo_viaje) === 'NO');
  txt(p, 'N35', ctx.viajeSi ? ctx.lugarViajeUp : '');
  txt(p, 'W35', ctx.viajeSi ? ctx.fvd.diaPad : '');
  txt(p, 'Y35', ctx.viajeSi ? ctx.fvd.mesPad : '');
  txt(p, 'AA35', ctx.viajeSi ? ctx.fvd.ano : '');

  txt(p, 'G37', ctx.fs.diaPad);
  txt(p, 'I37', ctx.fs.mesPad);
  txt(p, 'K37', ctx.fs.ano);
  wrap(p, 'Q38', up(datosObj.diagnostico_cie10), 2, { fontSize: 6.8, padLeft: 4, padRight: 6, minSize: 3.5 });

  const vacUp = up(datosObj.antecedente_vacunal);
  chk(p, 'G41', vacUp === 'SI');
  chk(p, 'I41', vacUp === 'NO');
  chk(p, 'M41', vacUp === 'DESCONOCE');

  chk(p, 'R41', ctx.esaviAplica && ctx.esaviGraveUp === 'SI');
  chk(p, 'T41', ctx.esaviAplica && ctx.esaviGraveUp === 'NO');

  if (vacUp === 'SI') {
    wrap(p, 'E43', ctx.vacunasLista, 2, { minSize: 3.4 });
    txt(p, 'M43', up(datosObj.num_dosis));
    txt(p, 'S43', ctx.fv.diaPad);
    txt(p, 'U43', ctx.fv.mesPad);
    txt(p, 'W43', ctx.fv.ano);
  }

  chk(p, 'G45', ctx.sexoUp !== 'MASCULINO' && ctx.embUp === 'SI');
  chk(p, 'I45', ctx.sexoUp !== 'MASCULINO' && ctx.embUp === 'NO');
  txt(p, 'U45', ctx.semGest);

  chk(p, 'F48', ctx.muestraSi);
  chk(p, 'H48', up(datosObj.muestra) === 'NO');
  if (ctx.muestraSi) {
    txt(p, 'J49', up(datosObj.tipo_muestra), { align: 'left', padLeft: 17 });
    txt(p, 'Q49', ctx.fm.diaPad);
    txt(p, 'S49', ctx.fm.mesPad);
    txt(p, 'U49', ctx.fm.ano);
    txt(p, 'W49', ctx.fm.diaPad);
    txt(p, 'Y49', ctx.fm.mesPad);
    txt(p, 'AA49', ctx.fm.ano);
    txt(p, 'C51', ctx.estabUp || ctx.instUp, { align: 'left', minSize: 3.8 });
    txt(p, 'J53', ctx.medicoNombre, { align: 'left', padLeft: 4, padRight: 6, minSize: 3.5 });

    txt(p, 'C57', up(datosObj.tipo_muestra), { align: 'left', padLeft: 14 });
    txt(p, 'H57', ctx.fm.diaPad);
    txt(p, 'J57', ctx.fm.mesPad);
    txt(p, 'L57', ctx.fm.ano);
    chk(p, 'N57', up(datosObj.muestra_adecuada) === 'SI');
    chk(p, 'O57', up(datosObj.muestra_adecuada) === 'NO');

    chk(p, 'F62', ctx.resUp === 'POSITIVO');
    chk(p, 'J62', ctx.resUp === 'NEGATIVO');
    chk(p, 'O62', ctx.resUp === 'DUDOSO' || ctx.resUp === 'INDETERMINADO');
    chk(p, 'H63', ctx.resUp === 'NO PROCESADA');
    txt(p, 'U62', up(datosObj.agente), { align: 'left' });
    txt(p, 'U63', up(datosObj.tecnica), { align: 'left' });
  }
  txt(p, 'E64', up(datosObj.obs_epidemiologicas), { align: 'left' });

  txt(p, 'AB66', String(ctx.totalSintomaticos));

  chk(p, 'J69', ctx.hospUp === 'NO' && Boolean(datosObj.fecha_atencion));
  chk(p, 'J70', ctx.hospUp === 'SI' && ctx.uciUp !== 'SI');
  chk(p, 'J71', ctx.hospUp === 'SI' && ctx.uciUp === 'SI');

  chk(p, 'Z69', ctx.condEgUp === 'VIVO');
  chk(p, 'Z70', ctx.condEgUp === 'CON DISCAPACIDAD');
  chk(p, 'Z71', ctx.esFallecido);
  if (ctx.esFallecido) {
    txt(p, 'L72', ctx.ff.diaPad);
    txt(p, 'N72', ctx.ff.mesPad);
    txt(p, 'P72', ctx.ff.ano);
  }

  chk(p, 'I74', ctx.resUp === 'POSITIVO' || ctx.confUp !== '');
  chk(p, 'L74', ctx.resUp === 'NEGATIVO');
  chk(p, 'P74', ctx.resUp === 'DUDOSO' || ctx.resUp === 'NO CONCLUYENTE');

  if (ctx.hepAplica) {
    chk(p, 'F76', ctx.hepExpoUp.includes('CON RIESGO'));
    chk(p, 'I76', ctx.hepExpoUp.includes('SIN RIESGO'));
    wrap(p, 'N77', ctx.hepFactoresResumen, 2, { align: 'left', fontSize: 5.0, minSize: 3.4, padRight: 10 });
  }

  chk(p, 'H78', ctx.confUp.includes('LAB'));
  chk(p, 'H79', ctx.confUp.includes('CL'));
  chk(p, 'H80', ctx.confUp.includes('NEXO'));

  chk(p, 'M79', ctx.tipoCasoUp === 'IMPORTADO');
  chk(p, 'P79', ctx.tipoCasoUp === 'AUTOCTONO');
  chk(p, 'S79', ctx.tipoCasoUp === 'NO APLICA');

  if (ctx.esaviAplica) {
    chk(p, 'M81', ctx.esaviClasifUp.includes('VACUNA'));
    chk(p, 'S81', ctx.esaviClasifUp.includes('ESTRATEGIA') || ctx.esaviClasifUp.includes('PROGRAMA'));
    chk(p, 'W81', ctx.esaviClasifUp.includes('NO CONCL'));
    chk(p, 'AA81', ctx.esaviClasifUp.includes('COINCIDENTE'));
  }
}

export async function procesarFichaEpiGeneralPdf(datosObj) {
  const pdfBytes = await obtenerBytesPlantilla('./formato_epi_general.pdf', 'epi_general_pdf');
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const ctx = prepararContextoEpiGeneral(datosObj || {});
  const stamper = createPdfStamper(pages, boldFont);

  drawGeneralAnverso(stamper, datosObj || {}, ctx);
  drawGeneralReverso(stamper, datosObj || {}, ctx);
  drawGeneralEpi1(stamper, datosObj || {}, ctx);

  return pdfDoc;
}
