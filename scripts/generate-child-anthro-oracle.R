# Synthetic fixture generator, no health record inputs.
# Run against unmodified WHO Anthro 1.1.0 and AnthroPlus 1.1.0 source directories:
# Rscript scripts/generate-child-anthro-oracle.R ANTHRO_DIR ANTHROPLUS_DIR OUTPUT_TSV
args <- commandArgs(trailingOnly=TRUE)
stopifnot(length(args)==3)
a <- normalizePath(args[1L], mustWork=TRUE)
b <- normalizePath(args[2L], mustWork=TRUE)
official_a <- new.env(parent=globalenv())
official_b <- new.env(parent=official_a)
load(file.path(a, "R", "sysdata.rda"), envir=official_a)
load(file.path(b, "R", "sysdata.rda"), envir=official_b)
for (name in c("anthro-package.R", "assertions.R", "utils.R", "z-score-helper.R")) {
  sys.source(file.path(a,"R",name), envir=official_a)
}
for (path in list.files(file.path(a,"R"), pattern="^z-score.*\\.R$", full.names=TRUE)) {
  sys.source(path, envir=official_a)
}
# Link the unchanged official helpers exactly as anthroplus package imports them.
official_a$anthro_api_compute_zscore <- official_a$compute_zscore
official_a$anthro_api_compute_zscore_adjusted <- official_a$compute_zscore_adjusted
official_a$anthro_api_standardize_sex_var <- official_a$standardize_sex_var
official_a$anthro_api_standardize_oedema_var <- official_a$standardize_oedema_var
sys.source(file.path(b,"R","zscores.R"), envir=official_b)

set.seed(774819)
as_month <- function(age) floor(age/30.4375)
# Targeted cases: both sexes, under-six, exact 730/731 positional change,
# interpolation to both 0.1 cm references, domain ends, oedema/missingness,
# extreme observations and just-before-fifth birthday.
U <- data.frame(
  ageDays=c(0,0,41,42,182,183,274,730,731,731,999,1110,1299,1825,1826,500,800,400,900,721,900,1300,938,460),
  sex=rep(c("m","f"),12),
  weightKg=c(3.2,3.5,4.8,5.3,7.1,7.2,8,9.6,10.2,11.8,7.1,12.3,19.1,20,18.1,17,4.5,9.1,10.4,9,10,12,NA,7),
  lengthHeightCm=c(45,50,53,55,63.44,67.55,69,89,91.05,88.55,81.67,93.18,110,110,95,74,90,45,120,110,120.1,64.9,90,NA),
  rPosition=c("l","l","l","l","l","l","h","h","l","h","h","h","h","h","h","l","h","l","h","l","h","h","h","l"),
  rOedema=c(rep("n",15),"y",rep("n",8))
)
# Random but entirely synthetic combinations include plausible and implausible tails.
ages <- sample(0:1826,96)
positions <- ifelse(ages<731,"l","h")
flip <- ages>=275 & sample(c(TRUE,FALSE),96,replace=TRUE,prob=c(0.29,0.71))
positions[flip] <- ifelse(positions[flip]=="l","h","l")
U <- rbind(U,data.frame(ageDays=ages, sex=sample(c("m","f"),96,replace=TRUE),
  weightKg=round(pmax(0.5, (3 + 0.40*sqrt(ages))+rnorm(96,0,5)),3),
  lengthHeightCm=round(49+1.42*sqrt(ages)+rnorm(96,0,8),3),
  rPosition=positions,rOedema=ifelse(seq_along(ages)%%17==0,"y","n")))
U$ageMonths <- as_month(U$ageDays)
U$mode <- "who-2006"
outU <- with(U,official_a$anthro_zscores(sex=sex,age=ageDays,weight=weightKg,
                          lenhei=lengthHeightCm,measure=rPosition,oedema=rOedema))
U[,c("haz","waz","wflz","baz","fhaz","fwaz","fwflz","fbaz","adjustedCm","bmiKgM2")] <-
  outU[,c("zlen","zwei","zwfl","zbmi","flen","fwei","fwfl","fbmi","clenhei","cbmi")]

# Test official 60-month anchor centering, interpolation, WAZ retirement and upper edge.
O <- data.frame(
  ageDays=c(1826,1827,1828,1842,1857,3652,3653,3678,3683,6088,6969,6970,6971,3310,3011,3000),
  sex=rep(c("f","m"),8),
  weightKg=c(18,20,17,18.4,19.1,30,29,55,17,61,53,48,65,0.5,110,14),
  lengthHeightCm=c(110,111,108,110,113,140,139,147,152,167,171,165,178,140,132,118),
  rPosition="h",rOedema=c(rep("n",15),"y")
)
ages <- sample(1827:6969,80)
O <- rbind(O, data.frame(ageDays=ages, sex=sample(c("m","f"),80,replace=TRUE),
  weightKg=round(pmax(1,0.01*ages+rnorm(80,0,16)),3),
  lengthHeightCm=round(91+0.0115*ages+rnorm(80,0,16),3),
  rPosition="h",rOedema=ifelse(seq_along(ages)%%19==0,"y","n")))
O$ageMonths <- pmax(60,as_month(O$ageDays))
O$mode <- "who-2007"
outO <- with(O,official_b$anthroplus_zscores(sex=sex,age_in_months=pmax(60,ageDays/30.4375),
                      oedema=rOedema,height_in_cm=lengthHeightCm,weight_in_kg=weightKg))
O[,c("haz","waz","baz","fhaz","fwaz","fbaz","bmiKgM2")] <- outO[,c("zhfa","zwfa","zbfa","fhfa","fwfa","fbfa","cbmi")]
O$wflz <- O$fwflz <- NA_real_
O$adjustedCm <- O$lengthHeightCm

data <- rbind(U,O[,names(U)])
stopifnot(nrow(data)==216)
write.table(data,args[3L],sep="\t",row.names=FALSE,col.names=TRUE,quote=FALSE,na="")
